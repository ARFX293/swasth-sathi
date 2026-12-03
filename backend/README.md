# Swasth Sathi – Backend (Node.js + Express + PostgreSQL)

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
| POST | /api/appointments/:id/payment | Haan |
| POST | /api/payment/verify | Haan |
| POST | /api/payment/verify-link | Haan |
| POST | /api/payment/webhook | Razorpay only |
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
- Render Environment mein `DATABASE_URL`, `JWT_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `FRONTEND_URL`, `RESEND_API_KEY`, `PASSWORD_RESET_FROM`, aur `PASSWORD_RESET_URL` set karo. `FRONTEND_URL` aur `PASSWORD_RESET_URL` ko apne Render service URL par set karo; password reset URL HTTPS hona chahiye.
- Razorpay Dashboard ke same mode (Test ya Live) mein webhook banao: URL `https://<your-render-service>/api/payment/webhook`, event `payment_link.paid`. Dashboard mein jo webhook secret set karo, wahi `RAZORPAY_WEBHOOK_SECRET` ke roop mein Render Environment mein daalo. Production server is secret ke bina start nahi hoga.

## Blood test payments
- Appointment confirm karne ke liye fixed ₹99 booking fee pehle pay hoti hai.
- Test package ki listed fee appointment confirm hone ke baad alag se pay hoti hai.
- Local development without Razorpay keys uses simulated demo payments; production requires Razorpay API keys and the webhook secret.
- Each booking gets a unique Razorpay Payment Link with its own reference ID. The signed return callback gives immediate confirmation, and the `payment_link.paid` webhook updates the appointment even if the customer doesn't return to the site.
