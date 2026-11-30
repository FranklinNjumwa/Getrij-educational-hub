const { PrismaClient } = require('@prisma/client');

// Singleton pattern to prevent multiple Prisma instances
// (each route file was creating its own, which exhausts DB connections)
const globalForPrisma = globalThis;

const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

module.exports = prisma;
