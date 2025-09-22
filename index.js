// server.js
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = 5000;
const JWT_SECRET = "your_secret_key";

app.use(cors());
app.use(express.json());

let users = [];
let attendanceRecords = [
  {
    id: 1,
    username: "Alice",
    punchIn: new Date("2025-09-22T09:00:00"),
    punchOut: new Date("2025-09-22T17:00:00"),
    in_time: "09:00",
    out_time: "17:00",
    worked_hours: "8h 0m",
    message: "User has punched OUT"
  },
  {
    id: 2,
    username: "Bob",
    punchIn: new Date("2025-09-22T09:15:00"),
    punchOut: new Date("2025-09-22T18:00:00"),
    in_time: "09:15",
    out_time: "18:00",
    worked_hours: "8h 45m",
    message: "User has punched OUT"
  },
];

// ----- Register -----
app.post("/register", async (req, res) => {
  const { username, email, password, contact } = req.body;
  if (!username || !email || !password || !contact) {
    return res.status(400).json({ message: "All fields are required" });
  }

  if (users.find(u => u.email === email)) {
    return res.status(400).json({ message: "User already exists" });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = { id: Date.now(), username, email, contact, password: hashedPassword };
  users.push(newUser);

  res.status(201).json({ message: "User registered successfully" });
});

// ----- Login -----
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email);
  if (!user) return res.status(404).json({ message: "User not found" });

  const validPassword = bcrypt.compareSync(password, user.password);
  if (!validPassword) return res.status(401).json({ message: "Invalid password" });

  const token = jwt.sign(
    { id: user.id, email: user.email, username: user.username },
    JWT_SECRET,
    { expiresIn: "1h" }
  );

  res.json({
    token,
    user: { username: user.username, email: user.email, contact: user.contact }
  });
});

// ----- Auth middleware -----
function verifyToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Access denied. No token provided." });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ message: "Invalid or expired token" });
  }
}

// ----- Get Attendance -----
app.get("/attendance", (req, res) => {
  res.json(attendanceRecords);
});

// ----- Punch In -----
app.post("/punch-in", (req, res) => {
  const now = new Date();
  const username = "DemoUser"; // since no login
  const existing = attendanceRecords.find(r => r.username === username && !r.punchOut);

  if (existing) {
    return res.status(400).json({ message: "Already punched in. Please punch out first." });
  }

  const newRecord = {
    id: attendanceRecords.length + 1,
    username,
    punchIn: now,
    punchOut: null,
    in_time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    out_time: null,
    worked_hours: null,
    message: "User has punched IN"
  };

  attendanceRecords.push(newRecord);
  res.json({ message: "Punch In successful", record: newRecord });
});

// ----- Punch Out -----
app.post("/punch-out", (req, res) => {
  const now = new Date();
  const username = "DemoUser"; // since no login
  const record = attendanceRecords.find(r => r.username === username && !r.punchOut);

  if (!record) {
    return res.status(400).json({ message: "No active punch in found." });
  }

  const workedMs = now.getTime() - record.punchIn.getTime();
  const hours = Math.floor(workedMs / (1000 * 60 * 60));
  const minutes = Math.floor((workedMs / (1000 * 60)) % 60);
  const workedHours = `${hours}h ${minutes}m`;

  record.punchOut = now;
  record.out_time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  record.worked_hours = workedHours;
  record.message = "User has punched OUT";

  res.json({ message: "Punch Out successful", record });
});

// ----- Start server -----
app.listen(PORT, () => console.log(`✅ Server running on http://localhost:${PORT}`));
