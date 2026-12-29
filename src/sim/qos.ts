// P8 · mangle (mark-connection → mark-packet) y jerarquía de Simple Queues.
import type { HeaderLayer, PacketAnim, Step, TableData } from './types'

export type QosScenario = 'marks' | 'hierarchy' | 'no-parent'

export interface Queue {
  name: string
  parent?: string
  target: string
  packetMark?: string
  maxLimit: string
  priority?: string
}

export class Qos {
  static CONN_MARK = 'dns-conn'
  static PKT_MARK = 'dns-packets'
  static PARENT_LIMIT = '512k/512k'
  static TARGET = '192.168.1.0/24'

  static markConnection(protocol: string, dstPort: number): string | undefined {
    if (protocol === 'udp' && dstPort === 53) return Qos.CONN_MARK
  }

  /** Paso 1 con passthrough=yes: el paquete sigue a mark-packet. */
  static markPacket(connMark: string | undefined, passthrough: boolean): string | undefined {
    if (!passthrough || connMark !== Qos.CONN_MARK) return undefined
    return Qos.PKT_MARK
  }

  static parent(): Queue {
    return { name: 'TOTAL', target: Qos.TARGET, maxLimit: Qos.PARENT_LIMIT }
  }

  static dns(withParent: boolean): Queue {
    return {
      name: 'DNS',
      parent: withParent ? 'TOTAL' : undefined,
      target: Qos.TARGET,
      packetMark: Qos.PKT_MARK,
      maxLimit: Qos.PARENT_LIMIT,
      priority: '1/1',
    }
  }

  static resto(withParent: boolean): Queue {
    return {
      name: 'RESTO',
      parent: withParent ? 'TOTAL' : undefined,
      target: Qos.TARGET,
      maxLimit: Qos.PARENT_LIMIT,
      priority: '8/8',
    }
  }

  /** Simple queues de arriba hacia abajo. Sin packet-mark coincide con todo: DNS tiene que ir antes que RESTO. */
  static classify(packetMark: string | undefined, queues: Queue[]): string | undefined {
    for (const q of queues) {
      if (q.name === 'TOTAL') continue
      if (!q.packetMark || q.packetMark === packetMark) return q.name
    }
  }

  static competes(q: Queue): boolean {
    return q.parent === 'TOTAL'
  }
}

export class QosSim {
  steps: Step[] = []
  scn: QosScenario
  private fid = 0
  connHits = 0
  pktHits = 0
  queues: Queue[] = []

  constructor(scn: QosScenario) {
    this.scn = scn
  }

  static run(scn: QosScenario): QosSim {
    return new QosSim(scn).run()
  }

  private pkt(from: string, to: string, segment: string, label: string, layers: HeaderLayer[], lost = false): PacketAnim {
    return { fid: `q${++this.fid}`, from, to, segment, label, kind: 'tcp', layers, lost }
  }

  private dnsLayers(mark?: string): HeaderLayer[] {
    return [
      { title: 'Ethernet', fields: [{ k: 'EtherType', v: '2048 · IPv4' }] },
      {
        title: 'IP / UDP',
        fields: [
          { k: 'IP origen', v: '192.168.1.10', hl: true },
          { k: 'IP destino', v: '10.0.2.2', hl: true },
          { k: 'UDP', v: '· → 53', hl: true },
          { k: 'connection-mark', v: mark === Qos.PKT_MARK || mark === Qos.CONN_MARK ? Qos.CONN_MARK : '—' },
          { k: 'packet-mark', v: mark === Qos.PKT_MARK ? Qos.PKT_MARK : '—' },
        ],
      },
    ]
  }

  private mangleTable(): TableData {
    return {
      id: 'mangle',
      group: 'R1',
      title: '/ip firewall mangle print stats',
      columns: ['action', 'marca', 'passthrough', 'hits'],
      rows: [
        ['mark-connection', Qos.CONN_MARK, 'yes', String(this.connHits)],
        ['mark-packet', Qos.PKT_MARK, 'no', String(this.pktHits)],
      ],
    }
  }

  private queueTable(): TableData {
    return {
      id: 'queues',
      group: 'R1',
      title: '/queue simple print',
      columns: ['name', 'parent', 'packet-mark', 'priority', 'max-limit'],
      rows: this.queues.map((q) => [q.name, q.parent ?? '—', q.packetMark ?? '—', q.priority ?? '—', q.maxLimit]),
      empty: '(sin colas)',
    }
  }

  run(): this {
    const passthrough = true
    const conn = Qos.markConnection('udp', 53)
    const pkt = Qos.markPacket(conn, passthrough)
    this.push({
      title: '1. Marcar la conexión DNS',
      text: 'prerouting, protocol=udp, dst-port=53, action=mark-connection, new-connection-mark=dns-conn. passthrough=yes: el paquete tiene que seguir a la regla siguiente. Si fuera no, mark-packet queda en 0.',
      cmd: '/ip firewall mangle add chain=prerouting protocol=udp dst-port=53 action=mark-connection new-connection-mark=dns-conn passthrough=yes',
      packets: [this.pkt('C1', 'R1', 'lan1', 'UDP/53', this.dnsLayers(conn))],
      highlight: ['C1'],
      status: 'info',
    })
    this.connHits = 1
    this.pktHits = pkt ? 1 : 0
    this.push({
      title: '2. Marcar los paquetes de esa conexión',
      text: 'connection-mark=dns-conn, action=mark-packet, new-packet-mark=dns-packets, passthrough=no. Dos pasos: la respuesta DNS vuelve con puerto de origen 53, no de destino; la marca de conexión la identifica sin re-inspeccionar el puerto.',
      cmd: '/ip firewall mangle add chain=prerouting connection-mark=dns-conn action=mark-packet new-packet-mark=dns-packets passthrough=no',
      packets: [this.pkt('R1', 'INET', 'uplink', 'dns-packets', this.dnsLayers(pkt))],
      highlight: ['R1'],
      status: 'ok',
      output: '/ip firewall mangle print stats\n/tool torch interface=ether1 port=53',
    })
    if (this.scn === 'marks') return this

    const withParent = this.scn === 'hierarchy'
    this.queues = [Qos.parent(), Qos.dns(withParent), Qos.resto(withParent)]
    this.push({
      title: '3. TOTAL: crear la escasez',
      text: 'Sin tope no hay competencia. max-limit=512k/512k, por debajo del 1 Mbps de la CHR sin licencia. target=192.168.1.0/24 es obligatorio en v7.20.',
      cmd: '/queue simple add name=TOTAL target=192.168.1.0/24 max-limit=512k/512k',
      packets: [],
      highlight: ['R1'],
      status: 'info',
    })
    const cls = Qos.classify(pkt, this.queues)
    this.push({
      title: '4. DNS (priority 1) y RESTO (priority 8)',
      text: withParent
        ? 'DNS primero (las simple queues se evalúan de arriba abajo), parent=TOTAL, packet-mark=dns-packets, priority=1/1. RESTO sin packet-mark (todo lo demás), priority=8/8, mismo tope: la prioridad reparte. Las hijas sin parent no compiten con nadie.'
        : 'Las hijas no declaran parent=TOTAL. priority no hace nada: cada cola está suelta, TOTAL (primera en la lista) se queda con todo el tráfico y el DNS hace fila con la descarga.',
      cmd: withParent
        ? '/queue simple add name=DNS parent=TOTAL target=192.168.1.0/24 packet-mark=dns-packets max-limit=512k/512k priority=1/1\n/queue simple add name=RESTO parent=TOTAL target=192.168.1.0/24 max-limit=512k/512k priority=8/8'
        : '/queue simple add name=DNS target=192.168.1.0/24 packet-mark=dns-packets max-limit=512k/512k priority=1/1\n/queue simple add name=RESTO target=192.168.1.0/24 max-limit=512k/512k priority=8/8',
      packets: [this.pkt('C1', 'R1', 'lan1', cls ?? 'sin clase', this.dnsLayers(pkt))],
      highlight: ['R1'],
      status: withParent ? 'ok' : 'fail',
      output: withParent
        ? 'Con jerarquía, enlace saturado: ~21 ms, sin pérdida (cátedra).\nSin jerarquía / cola suelta: ~220 ms, 10 % de pérdida.'
        : 'Sin parent=TOTAL, priority no hace nada. Medido por la cátedra: ~220 ms y 10 % de pérdida, como una cola suelta.',
    })
    return this
  }

  private push(s: Omit<Step, 'tables'>) {
    this.steps.push({ ...s, tables: [this.mangleTable(), this.queueTable()] })
  }
}
