# Turnero para peluquería

Sistema de turnos para una peluquería de Esperanza (Santa Fe). Diferencial: cada día tiene su modalidad de atención (turnos, orden de llegada, mixto o cerrado), con horario cortado y excepciones por fecha.

Los datos reales están en Supabase. También hay un modo local de demo, sin backend. La especificación original está en `SPEC-turnero-peluqueria.md`.

## Stack

React + Vite + TypeScript, Tailwind CSS, Zustand, date-fns, Supabase.

## Accesos

| Ruta | Para quién | Acceso |
|---|---|---|
| `/reservas` (la raíz `/` lleva acá) | Clientes | Sin cuenta |
| `/panel` | Dueño / administradores | Mail y contraseña (PIN en modo local) |

Los clientes no tienen cuenta ni un panel propio para ver sus turnos.

## Uso: clientes

Desde `/reservas` se elige servicio, día y hora, y se deja nombre y WhatsApp. Máximo 2 turnos vivos por WhatsApp. En los días por orden de llegada solo se muestra el aviso de ir sin turno.

## Uso: panel

| Sección | Para qué |
|---|---|
| Agenda | Ver, cargar y cancelar turnos |
| Horarios | Modalidad de cada día, franjas y excepciones |
| Caja | Cobros |
| Clientes | Lista de clientes |
| Reportes | Gráficos y números |
| Recordatorios | Mensajes por WhatsApp |
| Configuración | Datos del local y ajustes |

### Alta de un administrador

No hay pantalla para esto; se hace en el dashboard de Supabase:

1. Authentication → Users → Add user.
2. En el editor SQL:

   ```sql
   insert into usuarios_panel (user_id) values ('<uuid del usuario>') on conflict do nothing;
   ```

Sin el segundo paso, el login muestra "no tiene acceso al panel". La configuración completa de Auth del proyecto remoto está en `supabase/README.md`.

## Correr

```
npm install
npm run dev
npm test
```

Abrir `http://localhost:5173/reservas` o `http://localhost:5173/panel`.

### Modo local o Supabase

Se elige con `VITE_BACKEND` en `.env.local` (ver `.env.example`):

- `local` (por defecto): demo con datos de ejemplo en el navegador. El PIN inicial del panel es `1234` y se pueden simular fecha y hora.
- `supabase`: datos reales. Requiere `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`.

**Atención:** `.env.example` viene con `supabase` y la URL del proyecto remoto. Con esa configuración, lo que se cargue o cancele desde tu máquina es real. Para probar sin riesgo, usar `VITE_BACKEND=local`.

## Publicar en Cloudflare Workers

Workers & Pages → Create → conectar el repo de GitHub. La configuración está en `wrangler.jsonc`.

| Ajuste | Valor |
|---|---|
| Rama de producción | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

Variables, en Settings → **Builds** → Variables and secrets (no en las de runtime):

| Variable | Valor |
|---|---|
| `VITE_BACKEND` | `supabase` |
| `VITE_SUPABASE_URL` | la URL del proyecto |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | la publishable key (nunca la `service_role`) |

La versión de Node sale de `.node-version`. Las rutas como `/reservas` y `/panel` las resuelve `not_found_handling` en `wrangler.jsonc`.

Después del primer deploy, en Supabase → Authentication → URL Configuration: poner la nueva URL como *Site URL* y agregar `https://<dominio>/panel` a *Redirect URLs*.

## Base de datos

Migraciones, comandos (`db:start`, `db:reset`, `db:test`) y modelo de seguridad: `supabase/README.md`.

## Estructura

- `src/domain/`: lógica pura (`getDia`, modalidades, impacto de cambios).
- `src/data/`: capa de datos intercambiable (localStorage o Supabase) y datos de ejemplo.
- `src/features/`: pantallas (horarios, reservas, agenda, caja, clientes, reportes, recordatorios y configuración).
- `supabase/`: esquema, funciones y permisos de la base.
