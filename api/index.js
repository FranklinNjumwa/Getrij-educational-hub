const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ─── Middleware ───────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ─── Routes ──────────────────────────────────────────────────
app.use('/api/auth',         require('./routes/auth'));
app.use('/api/resources',    require('./routes/resources'));
app.use('/api/admin',        require('./routes/admin'));
app.use('/api/payments',     require('./routes/payments'));
app.use('/api/quizzes',      require('./routes/quizzes'));
app.use('/api/upload',       require('./routes/upload'));
// ── Academy routes ────────────────────────────────────────────
app.use('/api/academy',      require('./routes/academy'));
app.use('/api/curriculum',   require('./routes/curriculum'));
app.use('/api/packs',        require('./routes/packs'));
app.use('/api/teacher',      require('./routes/teacher'));
app.use('/api/lesson-plans', require('./routes/lessonPlans'));
app.use('/api/parent',       require('./routes/parent'));
app.use('/api/progress',     require('./routes/progress'));

// ─── Health Check ────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    message: 'Getrij API is running!',
    version: '2.0.0',
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
});

// ─── 404 Handler ─────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// ─── Error Handler ───────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Internal server error' });
});

// ─── Start Server ────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🟢 Getrij API v2.0 running on http://localhost:${PORT}`);
  console.log(`   Uploads served at http://localhost:${PORT}/uploads\n`);
});
