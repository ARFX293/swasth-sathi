# Swasth Sathi Collection Center – Backend (Node.js + Express + PostgreSQL)

## Local par chalana
1. `npm install`
2. `.env.example` ko copy karke `.env` banao aur saari values bharo
3. `npm run dev`  (tables apne aap ban jate hain)

## API
| Method | Route | Login chahiye? |
|---|---|---|
| GET | /health | Nahi |
| GET | /api/config | Nahi |
| GET | /api/tests | Nahi |
| POST | /api/register, /api/login | Nahi |
| POST | /api/forgot-password, /api/reset-password | Nahi |
| GET | /api/me | Haan |
| GET / POST | /api/appointments | Haan |
| GET | /api/staff/appointments | Staff only |
| POST | /api/staff/appointments/:id/approve | Staff only |
| GET | /api/whatsapp | Haan |

## Render par deploy
- Build command: `npm install`  |  Start command: `npm start`
- Environment Variables mein .env ki saari cheezein daalo, aur `NODE_ENV=production`
- `FRONTEND_URL` mein apne frontend ka domain daalo, warna CORS block karega
- Password reset email ke liye Resend account/domain configure karo, phir `RESEND_API_KEY`, `PASSWORD_RESET_FROM`, aur frontend origin ke liye `PASSWORD_RESET_URL` set karo. Production mein `PASSWORD_RESET_URL` HTTPS wala frontend domain hona chahiye. Link 30 minute tak valid hota hai aur ek hi baar use ho sakta hai.
- Health check path: `/health`

## Render Docker deployment
- Repo root par `Dockerfile` hai. Render par **New → Web Service** chuno, repo connect karo, aur **Language = Docker** select karo. Root Directory blank chhodo, Dockerfile Path `Dockerfile` rakho, aur custom Build/Start command mat do.
- Web service frontend ko bhi serve karega, isliye site aur `/api` same Render URL par chalenge. Health check path `/health` set kar sakte ho.
- Render Environment mein DATABASE_URL, JWT_SECRET, FRONTEND_URL, RESEND_API_KEY, PASSWORD_RESET_FROM, PASSWORD_RESET_URL, and WHATSAPP_NUMBER set karo. FRONTEND_URL and PASSWORD_RESET_URL ko apne Render service URL par set karo; password reset URL HTTPS hona chahiye.

- Staff page: open /staff.html after signing into a staff account. The backend connects to Neon with DATABASE_URL; do not place that connection string in frontend code.
- To grant staff access, create the person account, then run this in Neon SQL Editor using the account email: UPDATE users SET is_staff = TRUE WHERE email = 'staff@yourdomain.com'; Only an account marked is_staff can open staff data.
- Staff approval records the UPI transaction reference, staff account, and time. Staff must check the business UPI account before approving.

## Blood test payments
- Booking form appointment save karke frontend/assets/upi.jpeg UPI QR image dikhata hai.
- QR payments app se automatically verify nahi hote. Clinic payment manually check karega; tab tak appointment pending rahega.