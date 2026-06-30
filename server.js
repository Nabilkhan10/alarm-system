const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'employees.json');

// Track online employees: employeeId -> { socketId, name, username, connectedAt }
const onlineEmployees = new Map();
// Track admin sockets
const adminSockets = new Set();

function loadData() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
}

function broadcastEmployeeList() {
  const list = Array.from(onlineEmployees.entries()).map(([id, info]) => ({
    id,
    name: info.name,
    username: info.username,
    department: info.department,
    connectedAt: info.connectedAt
  }));

  adminSockets.forEach((socketId) => {
    io.to(socketId).emit('employees:update', list);
  });
}

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
const sessionMiddleware = session({
  secret: 'employee-alarm-secret-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
});

app.use(sessionMiddleware);
app.use(express.static(path.join(__dirname, 'public')));

// --- Auth routes ---

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const data = loadData();

  if (username === data.admin.username) {
    const valid = await bcrypt.compare(password, data.admin.password);
    if (valid) {
      req.session.user = { username, role: 'admin', name: 'Administrator' };
      return res.json({ success: true, role: 'admin', redirect: '/admin.html' });
    }
  }

  const employee = data.employees.find((e) => e.username === username);
  if (employee) {
    const valid = await bcrypt.compare(password, employee.password);
    if (valid) {
      req.session.user = {
        id: employee.id,
        username: employee.username,
        name: employee.name,
        department: employee.department,
        role: 'employee'
      };
      return res.json({ success: true, role: 'employee', redirect: '/employee.html' });
    }
  }

  res.status(401).json({ error: 'Invalid username or password' });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/me', (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  res.json(req.session.user);
});

// --- Admin routes ---

app.get('/api/admin/employees', requireAdmin, (req, res) => {
  const data = loadData();
  const employees = data.employees.map((emp) => ({
    id: emp.id,
    username: emp.username,
    name: emp.name,
    department: emp.department,
    online: onlineEmployees.has(emp.id),
    connectedAt: onlineEmployees.get(emp.id)?.connectedAt || null
  }));
  res.json(employees);
});

app.post('/api/admin/employees', requireAdmin, async (req, res) => {
  const { username, password, name, department } = req.body;
  if (!username || !password || !name) {
    return res.status(400).json({ error: 'Username, password, and name are required' });
  }

  const data = loadData();
  if (data.employees.some((e) => e.username === username)) {
    return res.status(409).json({ error: 'Username already exists' });
  }

  const hashed = await bcrypt.hash(password, 10);
  const newEmployee = {
    id: 'emp' + Date.now(),
    username,
    password: hashed,
    name,
    department: department || 'General'
  };

  data.employees.push(newEmployee);
  saveData(data);

  res.json({
    id: newEmployee.id,
    username: newEmployee.username,
    name: newEmployee.name,
    department: newEmployee.department
  });
});

app.delete('/api/admin/employees/:id', requireAdmin, (req, res) => {
  const data = loadData();
  const index = data.employees.findIndex((e) => e.id === req.params.id);
  if (index === -1) {
    return res.status(404).json({ error: 'Employee not found' });
  }

  data.employees.splice(index, 1);
  saveData(data);
  res.json({ success: true });
});

// --- Socket.io ---

io.engine.use((req, res, next) => {
  sessionMiddleware(req, res, next);
});

io.use((socket, next) => {
  const sess = socket.request.session;
  if (!sess || !sess.user) {
    return next(new Error('Unauthorized'));
  }
  socket.user = sess.user;
  next();
});

io.on('connection', (socket) => {
  const user = socket.user;

  if (user.role === 'admin') {
    adminSockets.add(socket.id);
    socket.emit('employees:update', Array.from(onlineEmployees.entries()).map(([id, info]) => ({
      id,
      name: info.name,
      username: info.username,
      department: info.department,
      connectedAt: info.connectedAt
    })));
  }

  if (user.role === 'employee') {
    onlineEmployees.set(user.id, {
      socketId: socket.id,
      name: user.name,
      username: user.username,
      department: user.department,
      connectedAt: new Date().toISOString()
    });
    broadcastEmployeeList();
  }

  socket.on('admin:trigger-alarm', ({ employeeId, all }) => {
    if (user.role !== 'admin') return;

    if (all) {
      onlineEmployees.forEach((info) => {
        io.to(info.socketId).emit('alarm:trigger', {
          message: 'EMERGENCY ALERT — Report to work immediately!',
          timestamp: new Date().toISOString()
        });
      });
      return;
    }

    const target = onlineEmployees.get(employeeId);
    if (target) {
      io.to(target.socketId).emit('alarm:trigger', {
        message: 'EMERGENCY ALERT — Report to work immediately!',
        timestamp: new Date().toISOString()
      });
    }
  });

  socket.on('employee:ack-alarm', () => {
    if (user.role !== 'employee') return;
    adminSockets.forEach((socketId) => {
      io.to(socketId).emit('alarm:acknowledged', {
        employeeId: user.id,
        name: user.name,
        timestamp: new Date().toISOString()
      });
    });
  });

  socket.on('disconnect', () => {
    if (user.role === 'admin') {
      adminSockets.delete(socket.id);
    }
    if (user.role === 'employee') {
      onlineEmployees.delete(user.id);
      broadcastEmployeeList();
    }
  });
});

server.listen(PORT, () => {
  console.log(`Employee Alarm System running at http://localhost:${PORT}`);
  console.log('Admin login: admin / admin123');
  console.log('Employee logins: john, sarah, mike / password123');
});
