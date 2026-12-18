# backend-api — Salón de Estudio Colaborativo

API principal del Mini-proyecto 2 (750018C Proyecto Integrador I, Univalle).
Node.js + TypeScript + Express 5, con Firestore a través de Firebase Admin SDK.

El frontend **nunca** consulta Firestore directamente: todo dato pasa por esta API.

## Endpoints

Todas las rutas de `/api/v1` (menos `base-tecnica`) piden `Authorization: Bearer <ID token de Firebase>`.
El detalle de cada una (datos, respuestas y errores) está en Swagger: `/api-docs`.

| Método | Ruta | Qué hace |
| ------ | ---- | -------- |
| GET | `/health` | Comprueba que el servicio está vivo (no toca Firestore) |
| GET | `/api-docs` | Documentación Swagger, con los eventos de tiempo real |
| GET | `/api/v1/base-tecnica` | Lee `config/base-tecnica` en Firestore |
| POST | `/api/v1/auth/email/profile` | Crea o recupera el perfil de quien entra con correo |
| POST | `/api/v1/auth/google/profile` | Crea o actualiza el perfil de Google |
| GET | `/api/v1/auth/me` | Consulta el perfil de quien tiene sesión |
| PUT | `/api/v1/auth/username` | Asigna un username único |
| POST | `/api/v1/users` | Guarda el perfil de quien se registra con correo y contraseña |
| POST | `/api/v1/users/me/username` | Completa el perfil de una cuenta de Google |
| GET | `/api/v1/users/me` | Consulta los datos de quien tiene sesión |
| PATCH | `/api/v1/users/me` | Edita el perfil (US-04) |
| DELETE | `/api/v1/users/me` | Elimina la cuenta (US-05) |
| POST | `/api/v1/rooms` | Crea una sala (US-06) |
| GET | `/api/v1/rooms` | Lista mis salas |
| GET | `/api/v1/rooms/{id}` | Consulta una sala |
| PATCH | `/api/v1/rooms/{id}` | Edita el nombre de la sala; solo el anfitrión (US-07) |
| DELETE | `/api/v1/rooms/{id}?alcance=todos\|mi` | Solo el anfitrión (US-07). `todos` (por defecto) elimina la sala y su chat para todo el grupo; `mi` solo la oculta de su lista y el historial sigue para quien tenga el enlace |
| GET | `/api/v1/rooms/{id}/messages` | Historial del chat, paginado (US-11) |

El chat, la presencia y la videollamada no son rutas: van por Socket.IO en
[backend-realtime](https://github.com/miniproyecto-2-pi-1/backend-realtime).

### Límite de peticiones

Cada persona (por uid) puede hacer hasta 120 peticiones por minuto. Al pasarse, la API responde
`429` con `RATE_LIMITED` y el encabezado `Retry-After` (segundos para volver a intentar).

Respuestas de error, siempre con el mismo formato:

```json
{ "error": { "code": "FIRESTORE_UNAVAILABLE", "message": "No pudimos obtener el dato..." } }
```

## Estructura (por capas)

```
src/
├── server.ts            # Arranca el servidor (puerto)
├── app.ts               # Middlewares, rutas, Swagger, errores
├── config/              # Variables de entorno y Firebase Admin
├── routes/              # Rutas HTTP → controller
├── controllers/         # Petición/respuesta HTTP → service
├── services/            # Lógica y traducción de errores → repository
├── repositories/        # Único lugar que habla con Firestore
├── middlewares/         # 404 y manejador central de errores
├── errors/              # AppError (errores controlados)
└── docs/openapi.ts      # Especificación Swagger
```

## Variables de entorno

Ver `.env.example`. Ninguna credencial real va al repositorio.

| Variable                | Obligatoria | Descripción                                             |
| ----------------------- | ----------- | ------------------------------------------------------- |
| `PORT`                  | No          | Puerto (Render lo asigna solo; local: 3000)             |
| `CORS_ORIGINS`          | No          | Orígenes permitidos, separados por coma (URL de Vercel) |
| `FIREBASE_PROJECT_ID`   | Sí          | ID del proyecto de Firebase                             |
| `FIREBASE_CLIENT_EMAIL` | Sí          | `client_email` de la service account                    |
| `FIREBASE_PRIVATE_KEY`  | Sí          | `private_key` de la service account (con `\n`)          |
| `FIRESTORE_TIMEOUT_MS`  | No          | Espera máxima a Firestore antes de responder 503        |

## Cómo ejecutarlo

### Con Docker (recomendado)

```bash
cp .env.example .env      # y llenar los valores
docker build -t backend-api .
docker run --env-file .env -p 3000:3000 backend-api
```

### Todo el sistema (frontend + API) con docker-compose

Frontend y backend están en repositorios distintos. `docker-compose.yml` vive en este repo y
busca el frontend en `../frontend`, así que hay que clonar ambos lado a lado:

```bash
mkdir salon-estudio && cd salon-estudio
git clone <url-de-este-repo> backend-api
git clone <url-del-repo-frontend> frontend
cd backend-api
cp .env.example .env      # y llenar los valores
docker compose up --build
```

- Frontend: <http://localhost:5173>
- API: <http://localhost:3000> · Swagger: <http://localhost:3000/api-docs>

### Sin Docker (desarrollo)

```bash
npm install
cp .env.example .env      # y llenar los valores
npm run dev               # recarga automática
```

Abrir <http://localhost:3000/api-docs>.

## Despliegue en Render

1. New → Web Service → conectar este repositorio (Root Directory vacío: el `Dockerfile` está en la raíz).
2. **Runtime: Docker** (Render detecta el `Dockerfile`).
3. En *Environment* agregar `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` y `CORS_ORIGINS` con la URL de Vercel.
4. **Health Check Path**: `/health`.
5. **Despliegue continuo:** con *Auto-Deploy* en *On Commit*, cada integración a `main` construye y despliega la versión nueva sola. Se comprueba en *Deploys*: la columna *Trigger* debe mostrar el commit nuevo, no *Manual*.
6. **NODE_ENV:** en Render debe valer `production`.
URL publicada: <https://backend-api-ygz0.onrender.com> · Swagger: <https://backend-api-ygz0.onrender.com/api-docs/>

## Reglas de Firestore

`firestore.rules` niega todo acceso directo de clientes. Se publican en la consola de Firebase
(Firestore → Reglas). El Admin SDK que usa esta API no está sujeto a ellas.
