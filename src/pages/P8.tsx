import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Lab from '../components/Lab'
import { Card, Commands, Controls, Grid2, Informe, PageHeader, Questions, ScenarioTabs, Trouble } from '../components/Content'
import { p8Topology } from '../data/topologies'
import { QosSim, type QosScenario } from '../sim/qos'

export default function P8() {
  const [scn, setScn] = useState<QosScenario>('marks')
  const steps = useMemo(() => QosSim.run(scn).steps, [scn])
  return (
    <div>
      <PageHeader
        tag="Práctica 8 · Unidad 5 · Tráfico y políticas"
        title="Mangle + QoS: priorizar DNS"
        subtitle="Primero clasificar: con /ip firewall mangle, R1 le pone una marca a las conexiones DNS y después a cada uno de sus paquetes. La marca sola no cambia nada: es una etiqueta interna del router. Después encolar: una jerarquía de colas que lee esa marca y sirve el DNS primero cuando el enlace no alcanza. Y al final, medir: la prueba de que anda no son los contadores, es la latencia con el enlace saturado."
        chips={['dns-conn → dns-packets', 'TOTAL + DNS + RESTO', '512k', 'priority=1', '1 Mbps CHR free', 'RouterOS 7.20.4']}
      />
      <p className="mb-4 text-sm text-slate-600">
        Viene de{' '}
        <Link to="/p7" className="font-semibold text-teal-800 underline">
          P7 · NAT de carrier
        </Link>
        . No se desarma: P8 usa la misma R1, la misma <code>lan1</code> y el mismo uplink. R1 conserva el masquerade de la Parte A de P7.
      </p>
      <Controls>
        <ScenarioTabs
          value={scn}
          onChange={setScn}
          options={[
            { id: 'marks', label: 'mangle: conexión y paquete' },
            { id: 'hierarchy', label: 'Jerarquía TOTAL + DNS + RESTO' },
            { id: 'no-parent', label: 'Error: hijas sin parent' },
          ]}
        />
      </Controls>
      <Lab key={scn} topo={p8Topology()} steps={steps} />
      <Grid2>
        <Card title="Cómo se reparten los bloques">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1">Bloque</th>
                <th>Min</th>
                <th>Qué pasa</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono whitespace-nowrap">1 · mié</td>
                <td className="pr-2 font-mono">0–25</td>
                <td>
                  P7, Parte D: <code>raw</code>
                </td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono whitespace-nowrap">1 · mié</td>
                <td className="pr-2 font-mono">25–35</td>
                <td>Paso 1 · la topología de P7, reducida</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono whitespace-nowrap">1 · mié</td>
                <td className="pr-2 font-mono">35–80</td>
                <td>Pasos 2–4 · mangle: marcar conexión, marcar paquete, ver que cuenta</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono whitespace-nowrap">1 · mié</td>
                <td className="pr-2 font-mono">80–90</td>
                <td>Qué queda armado para el jueves</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono whitespace-nowrap">2 · jue</td>
                <td className="pr-2 font-mono">0–25</td>
                <td>Paso 5 · la cola padre: crear la escasez</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono whitespace-nowrap">2 · jue</td>
                <td className="pr-2 font-mono">25–55</td>
                <td>Paso 6 · las dos hijas que compiten</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono whitespace-nowrap">2 · jue</td>
                <td className="pr-2 font-mono">55–80</td>
                <td>Paso 7 · medir: en reposo y saturado, con y sin jerarquía</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono whitespace-nowrap">2 · jue</td>
                <td className="pr-2 font-mono">80–90</td>
                <td>Preguntas de cierre y qué va al informe</td>
              </tr>
            </tbody>
          </table>
          <p className="text-sm">
            <b>No se desarma P7 el miércoles.</b> Lo que el jueves no esté levantado se pierde en el armado.
          </p>
        </Card>
        <Card title="Topología · la de P7, con C1 en lan1">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1">Interfaz de R1</th>
                <th>Red Interna</th>
                <th>IP de R1</th>
                <th>Conecta</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">ether1</td>
                <td>lan1</td>
                <td>
                  <code>192.168.1.1/24</code>
                </td>
                <td>C1 192.168.1.10</td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2 font-mono">ether4</td>
                <td>uplink</td>
                <td>
                  <code>10.0.2.1/24</code>
                </td>
                <td>internet 10.0.2.2</td>
              </tr>
            </tbody>
          </table>
          <p className="text-sm">
            Lo único que importa: que el DNS de C1 <b>atraviese R1</b>. lan2 y lan3 pueden quedar conectadas: no molestan. La Simple Queue apunta a <code>target=192.168.1.0/24</code>. Si quedó cargada la regla <code>forward</code> de la Parte D de P7, mirá <code>/ip firewall filter print</code> antes de culpar a mangle.
          </p>
        </Card>
      </Grid2>
      <Grid2>
        <Card title="Por qué no alcanza con una sola cola">
          <p>
            <code>priority</code> no acelera una cola: decide a quién se le sirve primero cuando varias colas hijas compiten por el ancho de banda de una misma cola padre. Una cola suelta con <code>priority=1</code> no prioriza nada. Hacen falta tres:
          </p>
          <pre className="overflow-x-auto rounded-md bg-slate-900 px-2.5 py-1.5 font-mono text-[12.5px] text-teal-200">{`TOTAL              ← el tope del enlace: acá se produce la escasez
├── DNS            priority=1   se sirve primero
└── RESTO          priority=8   se sirve con lo que sobra`}</pre>
          <p className="text-sm">
            El techo de la licencia: la CHR sin licencia mueve 1 Mbps por interfaz. Un <code>max-limit</code> de 10M nunca entra en juego. Por eso el tope de este lab es <b>512k</b>, por debajo del megabit.
          </p>
        </Card>
        <Card title="Los parámetros que importan">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1">Parámetro</th>
                <th>Significado</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-mono text-[13px]">target=192.168.1.0/24</td>
                <td>LAN de origen (obligatorio en v7.20)</td>
              </tr>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-mono text-[13px]">passthrough=yes (paso 1)</td>
                <td>el paquete sigue a la siguiente regla mangle</td>
              </tr>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-mono text-[13px]">passthrough=no (paso 2)</td>
                <td>corta el procesado mangle (eficiencia)</td>
              </tr>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-mono text-[13px]">parent=TOTAL</td>
                <td>sin esto la hija no compite con nadie</td>
              </tr>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-mono text-[13px]">priority=1/1 … 8/8</td>
                <td>quién se sirve primero (1 alta, 8 baja)</td>
              </tr>
              <tr className="border-t border-slate-100 align-top">
                <td className="py-1.5 pr-2 font-mono text-[13px]">max-limit=512k en el padre</td>
                <td>el tope que genera la escasez</td>
              </tr>
            </tbody>
          </table>
        </Card>
      </Grid2>
      <Grid2>
        <Commands
          items={[
            {
              cmd: 'ping 10.0.2.2       # desde C1',
              what: 'Antes de marcar nada, que C1 llegue al otro lado. R1 conserva el masquerade de la Parte A de P7: internet no tiene gateway.',
              where: 'C1',
            },
            {
              cmd: '# en internet (10.0.2.2)\n/ip dns set allow-remote-requests=yes\n/ip dns static add name=ejemplo.lab address=10.0.2.2',
              what: 'Un DNS del otro lado. Es el escenario, no lo que se evalúa.',
              where: 'internet',
            },
            {
              cmd: '# en C1: tiene que responder 10.0.2.2\n:put [:resolve ejemplo.lab server=10.0.2.2]',
              what: 'La consulta va dirigida a ese servidor, y atraviesa R1.',
              where: 'C1',
            },
            {
              cmd: '/ip firewall mangle add chain=prerouting protocol=udp dst-port=53 action=mark-connection new-connection-mark=dns-conn passthrough=yes',
              what: 'Paso 2. Marcar la conexión DNS. passthrough=yes: después viene otra regla que tiene que ver el mismo paquete.',
              where: 'R1',
            },
            {
              cmd: '/ip firewall mangle add chain=prerouting connection-mark=dns-conn action=mark-packet new-packet-mark=dns-packets passthrough=no',
              what: 'Paso 3. Marcar los paquetes de esa conexión. La cola lee dns-packets. Acá el recorrido de mangle ya puede cortarse. La respuesta DNS vuelve con puerto de origen 53, no de destino: por eso se marca la conexión y no el paquete a palo.',
              where: 'R1',
            },
            {
              cmd: '# en C1\n:put [:resolve ejemplo.lab server=10.0.2.2]',
              what: 'Generá consultas DNS y mirá en R1 los contadores. Las dos reglas tienen que subir.',
              where: 'C1',
            },
            {
              cmd: '# en R1\n/ip firewall mangle print stats\n/tool torch interface=ether1 port=53',
              what: 'Si sube la de conexión y la de paquete queda en 0: passthrough=no en la primera, o el nombre de la marca no coincide. Que cuenten no quiere decir que se priorice algo.',
              where: 'R1',
            },
            {
              cmd: '/queue simple add name=TOTAL target=192.168.1.0/24 max-limit=512k/512k',
              what: 'Paso 5. La cola padre que limita todo el tráfico de la LAN. En v7.20 target= es obligatorio. 512k queda por debajo del 1 Mbps de la CHR sin licencia.',
              where: 'R1',
            },
            {
              cmd: '/queue simple add name=DNS parent=TOTAL target=192.168.1.0/24 packet-mark=dns-packets max-limit=512k/512k priority=1/1\n/queue simple add name=RESTO parent=TOTAL target=192.168.1.0/24 max-limit=512k/512k priority=8/8',
              what: 'Paso 6. DNS primero (las simple queues se evalúan de arriba abajo), parent=TOTAL, packet-mark=dns-packets, priority=1/1. RESTO para todo lo demás, priority=8/8. El tope de las hijas llega al del padre: la prioridad hace el reparto.',
              where: 'R1',
            },
            {
              cmd: '/queue simple print stats',
              what: 'Los contadores de la cola suben aunque la prioridad no esté haciendo nada.',
              where: 'R1',
            },
            {
              cmd: ':for i from=1 to=8 do={:put [:time {:resolve ejemplo.lab server=10.0.2.2}]}',
              what: 'Paso 7. Medí la latencia del DNS en reposo, desde C1. :time dice cuánto tardó cada consulta.',
              where: 'C1',
            },
            {
              cmd: '/tool bandwidth-test address=10.0.2.2 direction=transmit protocol=udp local-tx-speed=800k duration=30s user=admin password=<clave de internet>',
              what: 'Saturá el enlace con tráfico que no sea DNS, desde C1 en otra terminal, y volvé a medir. 800k: por encima del tope de la cola (512k) y por debajo del 1 Mbps de la licencia de C1. Usuario y clave son los de la CHR de internet.',
              where: 'C1',
            },
          ]}
        />
        <Questions
          items={[
            {
              q: '¿Por qué se marca primero la conexión y después el paquete? ¿No alcanzaba con marcar el paquete directo?',
              a: 'mark-connection identifica la conexión una vez (protocolo/puerto). mark-packet busca por esa marca, no re-inspecciona. La respuesta DNS vuelve con puerto de origen 53 (el destino ya no es 53): una sola regla mark-packet a dst-port=53 no marcaría la vuelta. La cola solo mira packet-mark.',
            },
            {
              q: '¿Qué pasaría si priority fuera 8 en vez de 1? ¿Y si sacaras el parent=TOTAL de las dos hijas?',
              a: 'Con 8, el DNS se sirve último: bajo saturación se parece al caso «cola suelta» (~220 ms). Sin parent, las hijas no compiten: priority no hace nada. Pasa lo mismo si las tres quedan sueltas: TOTAL está primera y se queda con todo.',
            },
            {
              q: 'El tope del padre es 512k y una CHR sin licencia mueve 1 Mbps. ¿Por qué el lab no usa 10M, que sería un valor realista de un ISP?',
              a: 'Un max-limit de 10M nunca entra en juego: el enlace se satura en 1 Mbps por la licencia, y la jerarquía queda decorativa. 512k está por debajo a propósito, para que el efecto sea medible en la notebook. No es un valor de ISP real.',
            },
            {
              q: '¿Qué cambia si el DNS viaja sobre TCP o como DoH (DNS over HTTPS, puerto 443)? ¿Lo capturaría tu regla?',
              a: 'No. La regla es protocol=udp dst-port=53. 53/tcp o DoH/443 (o DoT/853) no coinciden. Habría que agregar TCP, o discutir que DoH se mezcla con el resto del HTTPS.',
            },
            {
              q: 'Proponé otra clase de tráfico que priorizarías en un ISP, y por qué.',
              a: 'VoIP/RTP o ICMP de control: poco volumen y muy sensibles a latencia/jitter, igual que el DNS. El criterio del lab: liviano, crítico, y si se atrasa se siente toda la sesión (la navegación, la llamada).',
            },
          ]}
        />
      </Grid2>
      <Grid2>
        <Card title="Cómo se mide el último criterio">
          <p className="text-sm">No alcanza con mirar contadores: hay que comparar contra vos mismo. Medí en reposo, saturá, volvé a medir. Después sacale el parent=TOTAL a las hijas, saturá y medí otra vez.</p>
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1"></th>
                <th>En reposo</th>
                <th>Enlace saturado</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2">Con la jerarquía (TOTAL + DNS + RESTO)</td>
                <td>~6 ms</td>
                <td>
                  <b>~21 ms</b>, sin pérdida
                </td>
              </tr>
              <tr className="border-t border-slate-100">
                <td className="py-1.5 pr-2">Con una sola cola suelta</td>
                <td>~5 ms</td>
                <td>
                  <b>~220 ms</b>, 10 % de pérdida
                </td>
              </tr>
            </tbody>
          </table>
          <p className="text-sm">
            Medido por la cátedra con esta configuración. Si con la jerarquía te da lo segundo: las hijas no tienen <code>parent=TOTAL</code>, o el tope del padre está por encima de lo que mueve la licencia.
          </p>
        </Card>
        <Informe
          items={[
            'mark-connection: la regla y su contador subiendo.',
            'mark-packet que usa la marca de conexión, con su contador.',
            'La jerarquía de colas: el padre y las dos hijas con parent=, en el orden correcto.',
            'La medición comparada: latencia en reposo y saturado, con y sin jerarquía.',
            'Las cinco preguntas de cierre.',
          ]}
          rubric={[
            ['mark-connection correcto', 20],
            ['mark-packet correcto (usa la marca de conexión)', 20],
            ['Jerarquía de colas correcta (padre + hijas con parent=)', 25],
            ['Medición comparada: latencia en reposo vs bajo carga', 20],
            ['Preguntas de cierre', 15],
          ]}
        />
      </Grid2>
      <Grid2>
        <Trouble
          rows={[
            ['la cola no cuenta nada', 'el packet-mark no coincide', 'verificar el nombre exacto de la marca'],
            ['no marca conexiones', 'DNS sobre TCP (53/tcp), o DoH/DoT', 'agregar la regla TCP, o discutir DoH'],
            ['marca pero no prioriza', 'las hijas no tienen parent=', 'sin padre no hay competencia: priority no hace nada'],
            ['la prioridad no se nota', 'max-limit del padre por encima de 1 Mbps', 'la CHR libre topea en 1 Mbps'],
            ['RESTO se lleva todo', 'quedó antes que DNS en la lista', 'las colas se evalúan de arriba abajo: subir DNS'],
            ['la regla de paquete no cuenta', 'passthrough=no en la primera regla', 'la primera va con passthrough=yes'],
            ['la cola no se crea', 'falta target= (obligatorio en v7.20)', 'agregar target=192.168.1.0/24'],
          ]}
        />
        <Card title="Tres decisiones del paso 6">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              <b>El orden.</b> Las simple queues se evalúan de arriba hacia abajo. DNS tiene que ir primero: RESTO sin <code>packet-mark</code> coincide con todo.
            </li>
            <li>
              <b>El parentesco.</b> Sin <code>parent=TOTAL</code> la hija no compite con nadie. <code>priority</code> no hace nada.
            </li>
            <li>
              <b>El tope de las hijas.</b> Dejarlas llegar al máximo del padre (512k) y que la prioridad haga el reparto. Si cada hija queda por debajo, no hay escasez compartida.
            </li>
          </ol>
        </Card>
      </Grid2>
      <p className="mt-6 text-sm text-slate-500">
        Entregable: informe de P8, se sube a la Tarea del campus. La rúbrica está al pie de la guía de la Práctica 8.
      </p>
    </div>
  )
}