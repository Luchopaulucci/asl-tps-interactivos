import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Lab from '../components/Lab'
import { Card, Commands, Controls, Grid2, Informe, PageHeader, Questions, ScenarioTabs, Trouble } from '../components/Content'
import { p7Topology } from '../data/topologies'
import { NatSim, type NatScenario } from '../sim/nat'

export default function P7() {
  const [scn, setScn] = useState<NatScenario>('fullnat')
  const steps = useMemo(() => NatSim.run(scn).steps, [scn])
  return (
    <div>
      <PageHeader
        tag="Práctica 7 · Unidad 4 · Acceso y NAT de carrier"
        title="NAT de carrier: Full-NAT y CGNAT determinístico"
        subtitle="La misma herramienta, para salir, esconder y encontrar. Primero lo de todos los días: que las LAN salgan a internet (masquerade) y publicar un servidor (port-forward). Después /ip firewall nat con dos intenciones opuestas. El Full-NAT esconde: C1 cree hablar con C2, le contesta C3, y C3 tampoco sabe quién le habla. El CGNAT determinístico preserva: tres clientes salen por la misma IP, y aun así se puede decir quién fue cada conexión. Al final, el firewall: qué deja pasar filter, qué descarta raw antes de rastrear, y por qué ninguno de los dos es NAT."
        chips={['2222→22', '1 regla de ida · la vuelta no lleva', '500 puertos fijos / cliente', '10.0.2.1', 'ether4 = uplink', 'RouterOS 7.20.4']}
      />
      <p className="mb-4 text-sm text-slate-600">
        Viene de{' '}
        <Link to="/p6b" className="font-semibold text-teal-800 underline">
          P6·B PPPoE
        </Link>
        . Las direcciones 100.64.x de esa práctica son las que un ISP traduce. Acá el lab usa las LAN 192.168.n.0/24. Sigue{' '}
        <Link to="/p8" className="font-semibold text-teal-800 underline">
          P8 · Mangle + QoS
        </Link>
        .
      </p>
      <Controls>
        <ScenarioTabs
          value={scn}
          onChange={setScn}
          options={[
            { id: 'fullnat', label: 'Full-NAT: C1→C2, sirve C3' },
            { id: 'cgnat', label: 'CGNAT: rangos fijos' },
            { id: 'firewall', label: 'filter + raw' },
          ]}
        />
      </Controls>
      <Lab key={scn} topo={p7Topology()} steps={steps} />
      <Grid2>
        <Card title="Cómo se reparten los 180 minutos">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1">Min</th>
                <th>Qué pasa</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">0–15</td>
                <td>Pasos 1–2 · armado y direccionamiento</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">15–40</td>
                <td>Pasos 3–4 · Parte A, masquerade y port-forward</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">40–80</td>
                <td>Pasos 5–7 · Parte B, Full-NAT: la ida, conntrack y el origen</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">80–110</td>
                <td>Pasos 8–9 · Parte C, CGNAT: rangos, la trampa del orden y verificación</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">110–125</td>
                <td>Paso 10 · auditoría y agotamiento</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">125–170</td>
                <td>
                  Pasos 11–14 · Parte D, el firewall: <code>input</code>, <code>forward</code> y <code>raw</code>
                </td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">170–180</td>
                <td>Preguntas de cierre y qué va al informe</td>
              </tr>
            </tbody>
          </table>
          <p className="text-sm">
            <b>Requisito duro:</b> R1 con <b>cuatro</b> adaptadores (tres LAN y el uplink), al menos un cliente que se pueda mover entre <code>lan1</code>, <code>lan2</code> y <code>lan3</code>, y un nodo «internet» del otro lado del uplink, <b>sin gateway</b>. En C3, un servicio TCP escuchando en el 22.
          </p>
        </Card>
        <Card title="Armado · cuatro adaptadores, ninguno es de gestión">
          <p className="text-sm">Con las máquinas <b>apagadas</b>. R1 puede ser el Router Borde. La interfaz de VirtualBox permite cuatro por VM y esta topología los usa todos.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr>
                  <th className="px-3 py-1">Nodo</th>
                  <th className="px-3">Adaptador 1</th>
                  <th className="px-3">Adaptador 2</th>
                  <th className="px-3">Adaptador 3</th>
                  <th className="px-3">Adaptador 4</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-100">
                  <td className="px-3 py-1.5 font-mono">R1</td>
                  <td className="px-3">
                    Red Interna <code>lan1</code>
                  </td>
                  <td className="px-3">
                    Red Interna <code>lan2</code>
                  </td>
                  <td className="px-3">
                    Red Interna <code>lan3</code>
                  </td>
                  <td className="px-3">
                    Red Interna <code>uplink</code>
                  </td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-3 py-1.5 font-mono">C1 / C2 / C3</td>
                  <td className="px-3">gestión</td>
                  <td className="px-3">Red Interna de su LAN</td>
                  <td className="px-3">—</td>
                  <td className="px-3">—</td>
                </tr>
                <tr className="border-t border-slate-100">
                  <td className="px-3 py-1.5 font-mono">internet</td>
                  <td className="px-3">gestión</td>
                  <td className="px-3">
                    Red Interna <code>uplink</code>
                  </td>
                  <td className="px-3">—</td>
                  <td className="px-3">—</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-sm">
            El nodo <code>internet</code> lleva solo <code>10.0.2.2/24</code>, <b>sin gateway</b>. A R1 se entra <b>por la consola de la VM</b>; WinBox se usa contra los clientes. Si no da la RAM para tres clientes: uno solo, y se lo mueve de Red Interna según el rol.
          </p>
        </Card>
      </Grid2>
      <Grid2>
        <Card title="Direccionamiento (paso 2)">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1">Interfaz de R1</th>
                <th>Red Interna</th>
                <th>IP de R1</th>
                <th>Del otro lado</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">ether1</td>
                <td>
                  <code>lan1</code>
                </td>
                <td>
                  <code>192.168.1.1/24</code>
                </td>
                <td>C1 192.168.1.10</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">ether2</td>
                <td>
                  <code>lan2</code>
                </td>
                <td>
                  <code>192.168.2.1/24</code>
                </td>
                <td>C2 192.168.2.10</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">ether3</td>
                <td>
                  <code>lan3</code>
                </td>
                <td>
                  <code>192.168.3.1/24</code>
                </td>
                <td>C3 192.168.3.10</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono font-bold">ether4</td>
                <td>
                  <code>uplink</code>
                </td>
                <td>
                  <code>10.0.2.1/24</code>
                </td>
                <td>internet 10.0.2.2</td>
              </tr>
            </tbody>
          </table>
          <p className="text-sm">
            El uplink es <b>ether4</b>. ether3 es la LAN de C3: no confundir la interfaz de salida con una LAN de cliente. Antes de tocar el NAT, desde cada cliente: ping al <code>.1</code> de su LAN; desde C1, ping a 192.168.3.10; desde internet, ping a 10.0.2.1. Si esto no anda, el NAT tampoco.
          </p>
        </Card>
        <Card title="Las tres tablas, en orden">
          <p className="text-sm">
            NAT reescribe direcciones; no decide qué pasa y qué no. Un paquete al entrar a R1 recorre:
          </p>
          <p className="font-mono text-sm">raw → (seguimiento de conexiones) → dstnat → filter → srcnat</p>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1">Tabla</th>
                <th>Qué hace</th>
                <th>Cadenas</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-mono">raw</td>
                <td className="pr-2">descarta antes de que exista la conexión: sin estado, barato</td>
                <td>
                  <code>prerouting</code>
                </td>
              </tr>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-mono">nat</td>
                <td className="pr-2">reescribe direcciones (partes A, B y C)</td>
                <td>
                  <code>dstnat</code>, <code>srcnat</code>
                </td>
              </tr>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-mono">filter</td>
                <td className="pr-2">acepta o descarta: el firewall propiamente dicho</td>
                <td>
                  <code>input</code> (al router), <code>forward</code> (a través)
                </td>
              </tr>
            </tbody>
          </table>
          <p className="text-sm">
            Las reglas de <code>/ip firewall nat</code> se evalúan solo con el primer paquete de cada conexión; el resto lo traduce conntrack.
          </p>
        </Card>
      </Grid2>
      <Grid2>
        <Card title="CGNAT · asignación de rangos">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1">Cliente</th>
                <th>src-address</th>
                <th>to-ports</th>
                <th>#</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2">C1</td>
                <td>
                  <code>192.168.1.10</code>
                </td>
                <td>
                  <code>1024-1523</code>
                </td>
                <td>500</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2">C2</td>
                <td>
                  <code>192.168.2.10</code>
                </td>
                <td>
                  <code>1524-2023</code>
                </td>
                <td>500</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2">C3</td>
                <td>
                  <code>192.168.3.10</code>
                </td>
                <td>
                  <code>2024-2523</code>
                </td>
                <td>500</td>
              </tr>
            </tbody>
          </table>
          <p className="text-sm">
            Salida R1: <code>10.0.2.1</code> por <code>ether4</code>. En v7.20 <code>to-ports</code> exige <code>protocol</code>: con solo tcp, el UDP de los clientes no entra. El masquerade de la Parte A tiene que seguir cubriendo lo que el CGNAT no cubre: estas reglas van <b>arriba</b> (<code>place-before=0</code> o <code>nat move</code>).
          </p>
        </Card>
        <Card title="Full-NAT vs CGNAT">
          <p className="text-sm">Las dos usan <code>/ip firewall nat</code> con intenciones opuestas.</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>
              <b>Dst-NAT</b> cambia el destino (port-forward, o C1→«C2» redirigido a C3).
            </li>
            <li>
              <b>Src-NAT</b> cambia el origen (masquerade de salida, o que C3 vea a R1).
            </li>
            <li>
              <b>Full-NAT</b> hace ambos sobre la misma conexión: oculta una redirección.
            </li>
            <li>
              <b>CGNAT determinístico</b> asigna a cada cliente un bloque fijo de puertos de la IP pública: sabiendo IP + puerto + timestamp se deduce el cliente, sin loguear cada conexión.
            </li>
          </ul>
        </Card>
      </Grid2>
      <Grid2>
        <Commands
          items={[
            {
              cmd: 'ping 192.168.1.1     # desde C1 (y .2.1 desde C2, .3.1 desde C3)\nping 192.168.3.10    # desde C1: las LAN se ven entre sí\nping 10.0.2.1        # desde internet: llega al uplink de R1',
              what: 'Antes del NAT. Si esto no anda, el NAT tampoco va a andar — y vas a buscar el error en la regla equivocada.',
              where: 'C1 / C2 / C3 / internet',
            },
            {
              cmd: '/tool sniffer quick interface=ether4',
              what: 'Desde C1, ping 10.0.2.2. No anda. El sniffer en ether4: ¿el paquete sale? ¿Con qué origen? internet no tiene gateway: no sabe volver a 192.168.1.10.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall nat add chain=srcnat out-interface=ether4 action=masquerade',
              what: 'Parte A. Todas las LAN salen con la dirección de R1 en el uplink. Cadena srcnat, acotada por la interfaz de salida.',
              where: 'R1',
            },
            {
              cmd: 'ping 10.0.2.2       # desde C1: ahora sí\n/ip firewall connection print detail where dst-address~"10.0.2.2"',
              what: 'La conexión en R1 tiene reply-dst-address=10.0.2.1.',
              where: 'C1 y R1',
            },
            {
              cmd: '/ip firewall nat add chain=dstnat in-interface=ether4 dst-address=10.0.2.1 protocol=tcp dst-port=2222 action=dst-nat to-addresses=192.168.3.10 to-ports=22',
              what: 'Parte A · port-forward. 10.0.2.1:2222 → 192.168.3.10:22. Una regla sin in-interface ni dst-address agarraría otro tráfico.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall nat add chain=dstnat src-address=192.168.1.10 dst-address=192.168.2.10 action=dst-nat to-addresses=192.168.3.10',
              what: 'Parte B · Dst-NAT. C1 va a C2 y R1 lo manda a C3. Para ping, sacá protocol=tcp o usá protocol=icmp (esta regla no lleva protocol: sirve para los dos).',
              where: 'R1',
            },
            {
              cmd: '/ip firewall connection print detail where src-address~"192.168.1.10"',
              what: 'Solo con la regla de ida: dst-address y reply-src-address. Conntrack traduce la vuelta; no hace falta una regla de retorno.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall nat add chain=srcnat src-address=192.168.1.10 dst-address=192.168.3.10 action=src-nat to-addresses=192.168.3.1',
              what: 'Parte B · Src-NAT. Cuando el paquete llega a srcnat ya pasó por dstnat: dst-address es el destino real (192.168.3.10), no el aparente. reply-dst-address=192.168.3.1: C3 ve a R1.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall nat print stats      # ¿la regla nueva suma paquetes?\n/ip firewall connection print detail where src-address~"192.168.1.10"',
              what: 'Si C3 sigue viendo a C1, la conexión se abrió antes de cargar la regla: cerrarla y abrir otra.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall nat add chain=srcnat protocol=tcp src-address=192.168.1.10 action=src-nat to-addresses=10.0.2.1 to-ports=1024-1523 out-interface=ether4\n/ip firewall nat add chain=srcnat protocol=udp src-address=192.168.1.10 action=src-nat to-addresses=10.0.2.1 to-ports=1024-1523 out-interface=ether4\n/ip firewall nat add chain=srcnat protocol=tcp src-address=192.168.2.10 action=src-nat to-addresses=10.0.2.1 to-ports=1524-2023 out-interface=ether4\n/ip firewall nat add chain=srcnat protocol=udp src-address=192.168.2.10 action=src-nat to-addresses=10.0.2.1 to-ports=1524-2023 out-interface=ether4\n/ip firewall nat add chain=srcnat protocol=tcp src-address=192.168.3.10 action=src-nat to-addresses=10.0.2.1 to-ports=2024-2523 out-interface=ether4\n/ip firewall nat add chain=srcnat protocol=udp src-address=192.168.3.10 action=src-nat to-addresses=10.0.2.1 to-ports=2024-2523 out-interface=ether4',
              what: 'Parte C · CGNAT. Una regla por cliente y por protocolo, out-interface=ether4 (el uplink, no la LAN de otro cliente). Tienen que quedar por encima del masquerade: place-before=0 o nat move. Sin borrar el masquerade.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall connection print detail where src-address=192.168.1.10\n/ip firewall nat print stats',
              what: 'C1 hacia 10.0.2.2: el puerto de origen traducido cae en 1024-1523. C2, en 1524-2023, sin solape.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall filter add chain=input protocol=icmp src-address=192.168.1.0/24 action=accept\n/ip firewall filter add chain=input protocol=icmp action=drop',
              what: 'Parte D · input. Solo LAN1 le hace ping al router. El accept va arriba: si el drop queda primero, a LAN1 también se le cae.',
              where: 'R1',
            },
            {
              cmd: 'ping 192.168.1.1    # desde C1: responde\nping 192.168.2.1    # desde C2: no\n/ip firewall filter print stats',
              what: 'input no es lo que atraviesa el router: es lo dirigido al router mismo.',
              where: 'C1 / C2 / R1',
            },
            {
              cmd: '/ip firewall filter add chain=forward dst-address=192.168.2.10 action=drop',
              what: 'Parte D · forward contra la dirección aparente. No corta el Full-NAT: filter ve el destino ya traducido (192.168.3.10). El contador queda en 0.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall filter add chain=forward dst-address=192.168.3.10 action=drop\n/ip firewall filter remove [find chain=forward dst-address=192.168.3.10]',
              what: 'La regla que sí corta, y se borra. Si queda cargada, la Parte B deja de andar.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall raw add chain=prerouting in-interface=ether4 src-address=192.168.0.0/16 action=drop',
              what: 'Parte D · raw. Spoofing desde el uplink: origen 192.168.x.x. En raw todavía no corrió conntrack.',
              where: 'R1',
            },
            {
              cmd: 'ip addr add 192.168.9.9/32 dev eth1      # la interfaz hacia el uplink\nping -c 3 -I 192.168.9.9 192.168.3.10',
              what: 'Falsificar el origen desde el nodo internet (si es un Linux).',
              where: 'internet',
            },
            {
              cmd: '/ip firewall raw print stats\n/ip firewall connection print',
              what: 'El contador de raw sube y el paquete no aparece en connection print.',
              where: 'R1',
            },
          ]}
        />
        <Questions
          items={[
            {
              q: '¿Por qué el ping de C1 a internet no andaba sin NAT, si el paquete sí salía por ether4?',
              a: 'Salía con origen 192.168.1.10. internet no tiene gateway ni ruta a 192.168.1.0/24, así que no sabe devolver. El masquerade pone origen 10.0.2.1; la respuesta vuelve a R1 y conntrack la des-traduce.',
            },
            {
              q: 'Si quien entra por el 2222 estuviera en la misma LAN que C3, ¿por dónde le volvería la respuesta? ¿Qué regla más haría falta? (hairpin NAT)',
              a: 'C3 respondería directo al cliente de su LAN, sin pasar por R1: el cliente esperaba la respuesta desde 10.0.2.1:2222 y no la reconoce. Falta un Src-NAT (hairpin) para que C3 vea origen = R1 y la vuelta pase otra vez por el router.',
            },
            {
              q: 'Con solo la regla de ida, ¿quién traduce las respuestas de C3? ¿Por qué no hace falta una regla para la vuelta?',
              a: 'Conntrack. Las reglas de /ip firewall nat se evalúan solo con el primer paquete; R1 recuerda dst-address y reply-src-address y deshace la traducción en los paquetes de vuelta.',
            },
            {
              q: 'Desde la perspectiva de C1, ¿cómo sabría (o no) que en realidad habla con C3?',
              a: 'No lo sabría por las cabeceras: ve destino 192.168.2.10. Podría sospecharlo si el servicio no es el de C2 (banner SSH, contenido web) o si C2 está apagado y aun así contesta.',
            },
            {
              q: '¿Por qué el CGNAT determinístico permite auditar sin loguear cada conexión?',
              a: 'Cada cliente tiene un bloque fijo de puertos. IP pública + puerto (+ timestamp, si hay reciclo) identifica al origen. Un CGNAT dinámico reasigna puertos: sin log no hay quién.',
            },
            {
              q: 'Con 500 puertos por cliente, ¿cuántas conexiones simultáneas soporta cada uno? ¿Qué pasa al agotarlos? ¿Cuántos clientes entran en una sola IP pública?',
              a: '500 simultáneas (un puerto por conexión SNAT). La 501 falla o espera. Puertos efímeros ~1024–65535 ≈ 64512; a 500 por cliente caben ~129 clientes por IP pública (64512/500). El lab usa 1024-2523 (tres rangos de 500).',
            },
            {
              q: 'Privacidad vs trazabilidad: ¿qué ve un servidor externo de los tres clientes?',
              a: 'La misma IP 10.0.2.1. No distingue C1 de C2 de C3 por la dirección. El ISP sí: el puerto de origen cae en un rango fijo. Full-NAT oculta; CGNAT determinístico preserva identidad hacia el operador.',
            },
            {
              q: 'Si un cliente cambia de dirección entre sesiones (P6), ¿qué le pasa a la auditoría?',
              a: 'El rango está atado a src-address. Si DHCP/PPPoE le da otra IP, el mapeo cliente↔puertos se rompe (o hay que rehacer las reglas). La auditoría «IP+puerto → cliente» asume que esa IP sigue siendo ese abonado.',
            },
            {
              q: '¿Por qué la regla forward contra 192.168.2.10 no corta el Full-NAT? ¿Qué dice eso del orden entre nat y filter?',
              a: 'filter corre después de dstnat: el destino ya es 192.168.3.10. Por eso hay que cortar contra la dirección traducida. NAT no es firewall, pero cambia lo que el firewall ve.',
            },
            {
              q: '¿Qué gana R1 descartando el spoofing en raw en vez de en filter, si en los dos casos el paquete se descarta?',
              a: 'CPU, no RAM. filter corre después de conntrack: cada paquete se rastreó antes de tirarse. raw lo tira antes. Un flood de millones/s satura la CPU en filter; la tabla de conexiones se llena con el tráfico que no se descarta.',
            },
            {
              q: 'raw también tiene action=notrack: deja pasar el tráfico pero le dice a conntrack que lo ignore. ¿Para qué querría un ISP no rastrear tráfico que sí deja pasar? ¿Y por qué un servicio con notrack no puede estar detrás de un src-nat ni de un firewall con estado?',
              a: 'Tráfico de muy alto volumen que no necesita estado (un transit, un peering) para no llenar la tabla ni gastar CPU. NAT y el filter con estado dependen de conntrack: sin rastreo no hay traducción de vuelta ni «related/established».',
            },
          ]}
        />
      </Grid2>
      <Grid2>
        <Informe
          items={[
            'La topología que armaste de verdad — cuántas VMs y cómo moviste los clientes.',
            'Masquerade y port-forward: el ping de C1 a internet antes y después, y la conexión del 2222 atendida por C3.',
            'Full-NAT: las dos reglas y la explicación de conntrack del paso 6.',
            'Transparencia: C1 ve 192.168.2.10, sirve C3, y la conexión en R1 con reply-dst-address=192.168.3.1.',
            'CGNAT: las reglas, con rangos fijos y sin solape, TCP y UDP, por encima del masquerade.',
            'Puertos en su rango, y la respuesta del reporte de abuso del paso 10.',
            'Firewall: input, los dos forward y raw, con los contadores de print stats.',
            'Las once preguntas de cierre.',
          ]}
          rubric={[
            ['Topología NAT montada y documentada', 5],
            ['Full-NAT: Dst-NAT, explicación de conntrack y Src-NAT sobre la misma conexión', 20],
            ['Evidencia de transparencia (C1 ve C2, sirve C3)', 10],
            ['CGNAT: reglas con rangos fijos y sin solape', 20],
            ['Evidencia de puertos dentro del rango y auditoría del origen', 20],
            ['Firewall: input, forward contra la dirección traducida y raw, con evidencia', 15],
            ['Preguntas de cierre', 10],
          ]}
        />
        <Trouble
          rows={[
            ['la conexión no se establece', 'falta ruteo o direccionamiento', 'volver al paso 2'],
            ['C1 llega a internet sin ninguna regla', 'internet tiene a 10.0.2.1 como gateway', 'sacárselo'],
            ['el port-forward no atiende', 'el puerto no coincide, o C3 no escucha en el 22', 'nat print stats y el servicio de C3'],
            ['las reglas del CGNAT quedan en 0', 'el masquerade está arriba y coincide primero', 'place-before=0 o nat move'],
            ['funciona el ping pero no TCP, o al revés', 'protocol= no coincide con la prueba', 'ajustar el protocolo de la regla'],
            ['ninguna regla suma en print stats', 'condición mal escrita', 'src-address / dst-address y el orden'],
            ['C3 sigue viendo a C1', 'la conexión se abrió antes de la regla srcnat', 'cerrarla y abrir otra'],
            ['to-ports rechazado', 'falta protocol= (obligatorio en v7.20)', 'agregarlo'],
            ['puertos fuera del rango', 'falta to-ports u otra regla coincide antes', 'revisar la regla del cliente'],
            ['sin salida al uplink', 'out-interface equivocada', 'verificar ether4'],
            ['a LAN1 se le cae el ping al router', 'el drop quedó arriba del accept', 'reordenar con filter print'],
            ['la Parte B dejó de andar', 'quedó cargada la regla forward que corta', 'filter remove'],
            ['el contador de raw no sube', 'in-interface equivocada, o la prueba no entra por el uplink', 'que el tráfico entre por ether4'],
          ]}
        />
      </Grid2>
      <p className="mt-6 text-sm text-slate-500">
        Entregable: informe de P7, se sube a la Tarea del campus. Después:{' '}
        <Link to="/p8" className="text-teal-800 underline">
          P8 · Mangle + QoS
        </Link>{' '}
        — no se desarma P7: usa la misma R1, lan1 y el uplink.
      </p>
    </div>
  )
}
