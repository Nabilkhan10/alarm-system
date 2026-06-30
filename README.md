# Employee Alarm System

Real-time emergency alert system for employees. Admins can trigger loud alarms on any employee who has the site open.

## Quick Start

```bash
npm install
npm start
```

Open **http://localhost:3000** in your browser.

## Demo Accounts

| Role     | Username | Password     |
|----------|----------|--------------|
| Admin    | admin    | admin123     |
| Employee | john     | password123  |
| Employee | sarah    | password123  |
| Employee | mike     | password123  |

## How It Works

1. **Employees** log in and keep the employee portal open in their browser.
2. **Admin** logs in to the admin portal and sees all employees with online/offline status.
3. When an emergency happens, admin clicks **Alarm** on a specific employee or **ALARM ALL** for everyone online.
4. The employee's browser plays a loud repeating alarm, shows a full-screen red alert, and sends a desktop notification.
5. The employee clicks **I'm Awake** to acknowledge — admin sees the confirmation.

## Features

- Employee login with session auth
- Admin portal with live online status (WebSockets)
- Individual or broadcast emergency alarms
- Loud alarm sound via Web Audio API
- Full-screen flashing alert overlay
- Desktop notifications
- Add/remove employees from admin panel
- Acknowledgment tracking

## Testing

1. Start the server: `npm start`
2. Open two browser windows:
   - Window 1: Log in as `admin` / `admin123`
   - Window 2: Log in as `john` / `password123`
3. In the admin portal, you'll see John as **Online**
4. Click the **Alarm** button next to John — his browser will ring
5. John clicks **I'm Awake** — admin sees the acknowledgment toast

## Production Notes

- Change the session secret in `server.js`
- Use HTTPS in production
- Consider a real database instead of JSON file storage
- Change default passwords immediately
