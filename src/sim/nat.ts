// P7 · Full-NAT y CGNAT determinístico en R1 (RouterOS 7.20.4).
import type { HeaderLayer, PacketAnim, Step, TableData } from './types'

export type NatScenario = 'fullnat' | 'cgnat' | 'firewall'

export interface CgnatRange {
  client: 'C1' | 'C2' | 'C3'
  src: string
  from: number
  to: number
}

export interface Conntrack {
  src: string
  dst: string
  replySrc: string
  replyDst: string
  protocol: string
}

/** Tablas que recorre un paquete al entrar a R1, en el orden de la guía. */
export const FW_ORDER = ['raw', 'conntrack', 'dstnat', 'filter', 'srcnat'] as const

export class Nat {
  static PUBLIC = '10.0.2.1'
  static APPARENT = '192.168.2.10'
  static REAL = '192.168.3.10'
  static C1 = '192.168.1.10'
  static GW_LAN3 = '192.168.3.1'
  static INET = '10.0.2.2'

  static RANGES: readonly CgnatRange[] = [
    { client: 'C1', src: '192.168.1.10', from: 1024, to: 1523 },
    { client: 'C2', src: '192.168.2.10', from: 1524, to: 2023 },
    { client: 'C3', src: '192.168.3.10', from: 2024, to: 2523 },
  ]

  static cgnatOf(src: string): CgnatRange | undefined {
    return Nat.RANGES.find((r) => r.src === src)
  }

  /** Puerto post-traducción: el primero del rango fijo del cliente. */
  static translate(src: string): { ip: string; port: number } | undefined {
    const r = Nat.cgnatOf(src)
    if (!r) return undefined
    return { ip: Nat.PUBLIC, port: r.from }
  }

  /** IP pública + puerto → cliente, sin log de cada conexión. */
  static audit(publicIp: string, port: number): CgnatRange | undefined {
    if (publicIp !== Nat.PUBLIC) return undefined
    return Nat.RANGES.find((r) => port >= r.from && port <= r.to)
  }

  static dstNat(src: string, dst: string): string {
    if (src === Nat.C1 && dst === Nat.APPARENT) return Nat.REAL
    return dst
  }

  /** srcnat ve el destino ya traducido. Con Src-NAT, C3 ve a R1. */
  static fullNat(src: string, dst: string, withSrcNat: boolean): Conntrack {
    const outDst = Nat.dstNat(src, dst)
    return {
      src,
      dst: `${outDst}:22`,
      replySrc: Nat.REAL,
      replyDst: withSrcNat ? `${Nat.GW_LAN3}` : src,
      protocol: 'tcp',
    }
  }

  /** filter corre después de dstnat: ve el destino real, no el aparente. */
  static dstAtFilter(originalDst: string): string {
    return Nat.dstNat(Nat.C1, originalDst)
  }
}

export class NatSim {
  steps: Step[] = []
  scn: NatScenario
  private fid = 0
  private conn: Conntrack | undefined

  constructor(scn: NatScenario) {
    this.scn = scn
  }

  static run(scn: NatScenario): NatSim {
    return new NatSim(scn).run()
  }

  private pkt(from: string, to: string, segment: string, label: string, layers: HeaderLayer[], kind: PacketAnim['kind'] = 'tcp', lost = false): PacketAnim {
    return { fid: `n${++this.fid}`, from, to, segment, label, kind, layers, lost }
  }

  private ipLayers(src: string, dst: string, extra: HeaderFieldLike[] = []): HeaderLayer[] {
    return [
      { title: 'Ethernet', fields: [{ k: 'EtherType', v: '2048 · IPv4' }] },
      {
        title: 'IP',
        fields: [
          { k: 'IP origen', v: src, hl: true },
          { k: 'IP destino', v: dst, hl: true },
          ...extra,
        ],
      },
    ]
  }

  private connTable(): TableData {
    return {
      id: 'conn',
      group: 'R1',
      title: '/ip firewall connection print',
      columns: ['src-address', 'dst-address', 'reply-src-address', 'reply-dst-address'],
      rows: this.conn ? [[this.conn.src, this.conn.dst, this.conn.replySrc, this.conn.replyDst]] : [],
      empty: '(vacía: raw descartó antes de conntrack)',
    }
  }

  private push(s: Omit<Step, 'tables'> & { tables?: TableData[] }) {
    this.steps.push({ ...s, tables: s.tables ?? (this.conn ? [this.connTable()] : []) })
  }

  run(): this {
    if (this.scn === 'fullnat') this.fullNat()
    else if (this.scn === 'cgnat') this.cgnat()
    else this.firewall()
    return this
  }

  private fullNat() {
    this.push({
      title: 'C1 abre TCP a 192.168.2.10:22',
      text: 'C1 cree hablar con C2. En R1 todavía no hay NAT: el paquete sale de C1 con destino 192.168.2.10.',
      cmd: '/ip firewall nat add chain=dstnat src-address=192.168.1.10 dst-address=192.168.2.10 action=dst-nat to-addresses=192.168.3.10',
      packets: [this.pkt('C1', 'R1', 'lan1', 'SYN → C2', this.ipLayers(Nat.C1, Nat.APPARENT, [{ k: 'TCP', v: '· → 22' }]))],
      highlight: ['C1'],
      status: 'info',
    })
    const afterDst = Nat.fullNat(Nat.C1, Nat.APPARENT, false)
    this.conn = afterDst
    this.push({
      title: 'Dst-NAT: el destino pasa a C3',
      text: 'Cadena dstnat: mismo origen, destino aparente 192.168.2.10, action=dst-nat, to-addresses=192.168.3.10. C1 no se entera. C3 todavía ve origen 192.168.1.10.',
      packets: [this.pkt('R1', 'C3', 'lan3', 'SYN → C3', this.ipLayers(Nat.C1, Nat.REAL, [{ k: 'TCP', v: '· → 22' }, { k: 'dst-nat', v: '192.168.2.10 → 192.168.3.10', hl: true }]))],
      highlight: ['R1', 'C3'],
    })
    this.push({
      title: 'Solo la regla de ida: la vuelta la hace conntrack',
      text: 'Nadie le dijo a R1 qué hacer con las respuestas de C3 (origen 192.168.3.10). dst-address ya es 192.168.3.10:22; reply-src-address=192.168.3.10. Conntrack des-traduce la vuelta: C1 ve origen 192.168.2.10.',
      cmd: '/ip firewall connection print detail where src-address~"192.168.1.10"',
      packets: [this.pkt('C3', 'R1', 'lan3', 'SYN-ACK', this.ipLayers(Nat.REAL, Nat.C1)), this.pkt('R1', 'C1', 'lan1', 'SYN-ACK (des-NAT)', this.ipLayers(Nat.APPARENT, Nat.C1))],
      highlight: ['R1'],
      status: 'ok',
      output: `src-address=${Nat.C1}\ndst-address=${Nat.REAL}:22\nreply-src-address=${Nat.REAL}\nreply-dst-address=${Nat.C1}`,
    })
    this.conn = Nat.fullNat(Nat.C1, Nat.APPARENT, true)
    this.push({
      title: 'Src-NAT: C3 ve a R1, no a C1',
      text: 'Cuando el paquete llega a srcnat, ya pasó por dstnat: dst-address tiene que ser 192.168.3.10 (el destino real), no 192.168.2.10. to-addresses=192.168.3.1. Full-NAT: ninguno de los dos extremos ve al otro. NAT se evalúa solo en el primer paquete: si la conexión ya existía, cerrarla y abrir otra.',
      cmd: '/ip firewall nat add chain=srcnat src-address=192.168.1.10 dst-address=192.168.3.10 action=src-nat to-addresses=192.168.3.1',
      packets: [this.pkt('R1', 'C3', 'lan3', 'SYN (src=R1)', this.ipLayers(Nat.GW_LAN3, Nat.REAL, [{ k: 'src-nat', v: '192.168.1.10 → 192.168.3.1', hl: true }]))],
      highlight: ['R1', 'C3'],
      status: 'ok',
      output: 'reply-dst-address=192.168.3.1  ·  C3 ve a R1, no a C1',
    })
  }

  private cgnat() {
    const rows = Nat.RANGES.map((r) => {
      const t = Nat.translate(r.src)!
      return [r.client, r.src, `${t.ip}:${t.port}`, `${r.from}-${r.to}`]
    })
    this.push({
      title: 'Tres clientes, una IP, rangos fijos',
      text: 'Los tres salen por 10.0.2.1 en ether4. Cada uno con su to-ports. En v7.20 to-ports exige protocol: hace falta tcp y udp. El masquerade de la Parte A sigue; estas reglas tienen que quedar arriba (si no, print stats queda en 0).',
      cmd: '/ip firewall nat add chain=srcnat protocol=tcp src-address=192.168.1.10 action=src-nat to-addresses=10.0.2.1 to-ports=1024-1523 out-interface=ether4',
      packets: [],
      tables: [
        {
          id: 'cgnat',
          group: 'R1',
          title: 'CGNAT determinístico',
          columns: ['cliente', 'src-address', 'traducción', 'to-ports'],
          rows,
        },
      ],
      status: 'info',
    })
    const t1 = Nat.translate(Nat.C1)!
    this.conn = { src: `${Nat.C1}:49152`, dst: `${Nat.INET}:80`, replySrc: Nat.INET, replyDst: `${t1.ip}:${t1.port}`, protocol: 'tcp' }
    this.push({
      title: 'C1 sale: el puerto cae en 1024-1523',
      text: 'Tráfico TCP de C1 hacia 10.0.2.2. El origen post-traducción es 10.0.2.1 con un puerto del rango de C1. C2 cae en 1524-2023, sin solape.',
      cmd: '/ip firewall connection print detail where src-address=192.168.1.10\n/ip firewall nat print stats',
      packets: [
        this.pkt('C1', 'R1', 'lan1', 'TCP', this.ipLayers(Nat.C1, Nat.INET)),
        this.pkt('R1', 'INET', 'uplink', `${t1.ip}:${t1.port}`, this.ipLayers(`${t1.ip}`, Nat.INET, [{ k: 'to-ports', v: '1024-1523', hl: true }])),
      ],
      highlight: ['C1', 'R1'],
      status: 'ok',
    })
    const who = Nat.audit(Nat.PUBLIC, 1777)!
    this.push({
      title: 'Reporte de abuso: 10.0.2.1:1777',
      text: `Un servidor externo reporta un ataque desde ${Nat.PUBLIC}, puerto 1777. Con la tabla de rangos, sin log de cada conexión: 1777 está en ${who.from}-${who.to} → ${who.client}. Si el CGNAT fuera dinámico, no se podría saber.`,
      packets: [],
      tables: [
        {
          id: 'audit',
          group: 'auditoría',
          title: '10.0.2.1:1777',
          columns: ['observado', 'rango', 'cliente'],
          rows: [[`${Nat.PUBLIC}:1777`, `${who.from}-${who.to}`, who.client]],
        },
      ],
      status: 'ok',
      output: '1777 ∈ 1524-2023  →  C2 (192.168.2.10)',
    })
  }

  private firewall() {
    this.push({
      title: 'NAT no es firewall: el orden de las tablas',
      text: 'raw descarta antes de que exista la conexión. dstnat reescribe. filter acepta o descarta (ya ve el destino traducido). srcnat reescribe el origen al salir.',
      cmd: 'raw → (seguimiento de conexiones) → dstnat → filter → srcnat',
      packets: [],
      tables: [
        {
          id: 'order',
          group: 'R1',
          title: 'Orden al entrar',
          columns: ['#', 'tabla'],
          rows: FW_ORDER.map((t, i) => [String(i + 1), t]),
        },
      ],
      status: 'info',
    })
    this.push({
      title: 'filter input: solo LAN1 le hace ping a R1',
      text: 'input es lo dirigido al router, no lo que lo atraviesa. Primero accept de LAN1, después drop: si el drop queda arriba, a C1 también se le cae.',
      cmd: '/ip firewall filter add chain=input protocol=icmp src-address=192.168.1.0/24 action=accept\n/ip firewall filter add chain=input protocol=icmp action=drop',
      packets: [
        this.pkt('C1', 'R1', 'lan1', 'ping OK', this.ipLayers(Nat.C1, '192.168.1.1'), 'icmp-req'),
        this.pkt('C2', 'R1', 'lan2', 'ping DROP', this.ipLayers(Nat.APPARENT, '192.168.2.1'), 'icmp-req', true),
      ],
      highlight: ['C1', 'C2'],
      status: 'ok',
    })
    const seen = Nat.dstAtFilter(Nat.APPARENT)
    this.conn = Nat.fullNat(Nat.C1, Nat.APPARENT, true)
    this.push({
      title: 'forward contra 192.168.2.10: no corta',
      text: `filter corre después de dstnat. El paquete ya tiene destino ${seen}, no ${Nat.APPARENT}. El contador de esa regla queda en 0 y el Full-NAT sigue andando.`,
      cmd: '/ip firewall filter add chain=forward dst-address=192.168.2.10 action=drop',
      packets: [this.pkt('R1', 'C3', 'lan3', `dst=${seen}`, this.ipLayers(Nat.GW_LAN3, seen))],
      highlight: ['R1'],
      status: 'ok',
      output: 'print stats de dst-address=192.168.2.10  →  0',
    })
    this.push({
      title: 'forward contra 192.168.3.10: sí corta — y se borra',
      text: 'Esa es la dirección que filter ve. Comprobarlo y borrarla: si queda, la Parte B deja de andar.',
      cmd: '/ip firewall filter add chain=forward dst-address=192.168.3.10 action=drop\n/ip firewall filter remove [find chain=forward dst-address=192.168.3.10]',
      packets: [this.pkt('R1', 'C3', 'lan3', 'DROP', this.ipLayers(Nat.GW_LAN3, Nat.REAL), 'tcp', true)],
      highlight: ['R1'],
      status: 'fail',
    })
    this.conn = undefined
    this.push({
      title: 'raw: spoofing por ether4, antes de conntrack',
      text: 'Por el uplink no puede llegar un paquete con origen 192.168.x.x. En raw todavía no se rastreó la conexión: descartarlo acá ahorra CPU. En filter, cada paquete ya pasó por conntrack.',
      cmd: '/ip firewall raw add chain=prerouting in-interface=ether4 src-address=192.168.0.0/16 action=drop',
      packets: [this.pkt('INET', 'R1', 'uplink', 'spoof 192.168.9.9', this.ipLayers('192.168.9.9', Nat.REAL, [{ k: 'raw', v: 'drop', hl: true }]), 'icmp-req', true)],
      highlight: ['INET', 'R1'],
      tables: [this.connTable()],
      status: 'ok',
      output: '/ip firewall raw print stats  →  el contador sube\n/ip firewall connection print  →  el paquete no aparece',
    })
  }
}

type HeaderFieldLike = HeaderLayer['fields'][number]
