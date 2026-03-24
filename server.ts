import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db, { initDb } from './src/db';
import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import path from 'path';
import { fileURLToPath } from 'url';
import { clientSchema } from './src/validators/client';
import { orderSchema } from './src/validators/order';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SECRET_KEY = process.env.JWT_SECRET || 'dev-secret-key-123';

// Initialize DB
initDb();

// Verificar se a coluna tax_id existe na tabela clients e adicionar se necessário
try {
  db.prepare('SELECT tax_id FROM clients LIMIT 1').get();
  console.log('✅ Coluna tax_id já existe.');
} catch (error) {
  console.log('⚠️ Coluna tax_id não encontrada. Adicionando...');
  db.exec('ALTER TABLE clients ADD COLUMN tax_id TEXT;');
  console.log('✅ Coluna tax_id adicionada com sucesso.');
}

// Seed initial data if empty
const userCount = db.prepare('SELECT count(*) as count FROM users').get() as { count: number };
if (userCount.count === 0) {
  console.log('Seeding database...');
  const insertCompany = db.prepare('INSERT INTO companies (name, plan) VALUES (?, ?)');
  const insertUser = db.prepare('INSERT INTO users (company_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)');
  
  const company1 = insertCompany.run('Tech Solutions Ltd', 'pro');
  const company2 = insertCompany.run('Cool Air Services', 'basic');
  
  const hash = bcrypt.hashSync('password123', 10);
  
  insertUser.run(company1.lastInsertRowid, 'Admin User', 'admin@tech.com', hash, 'admin');
  insertUser.run(company2.lastInsertRowid, 'Cool Tech', 'tech@coolair.com', hash, 'technician');
  console.log('Database seeded. Login: admin@tech.com / password123');
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(cors());

  // --- Middleware ---

  // Auth Middleware
  const authenticateToken = (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.sendStatus(401);

    jwt.verify(token, SECRET_KEY, (err: any, user: any) => {
      if (err) return res.sendStatus(403);
      (req as any).user = user;
      next();
    });
  };

  // --- Rota de teste (sem autenticação) ---
  app.get('/api/test', (_req, res) => {
    res.json({ message: 'Servidor funcionando!' });
  });

  // ========== ROTAS DE AUTENTICAÇÃO E CRUD ==========

  // Auth
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, company_id: user.company_id, role: user.role }, SECRET_KEY, { expiresIn: '8h' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, company_id: user.company_id } });
  });

  app.post('/api/auth/register', (req, res) => {
      // Simple registration for demo purposes
      const { companyName, name, email, password } = req.body;
      
      try {
        const existingUser = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        if (existingUser) return res.status(400).json({ message: 'Email already exists' });

        const insertCompany = db.prepare('INSERT INTO companies (name, plan) VALUES (?, ?)');
        const insertUser = db.prepare('INSERT INTO users (company_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)');

        const company = insertCompany.run(companyName, 'basic');
        const hash = bcrypt.hashSync(password, 10);
        insertUser.run(company.lastInsertRowid, name, email, hash, 'admin');

        res.json({ message: 'Registration successful' });
      } catch (error) {
          res.status(500).json({ message: 'Error registering user' });
      }
  });

  // ========== CLIENTES ==========

  // Listar clientes
  app.get('/api/clients', authenticateToken, (req, res) => {
    const user = (req as any).user;
    const clients = db.prepare('SELECT * FROM clients WHERE company_id = ? AND deleted_at IS NULL ORDER BY name').all(user.company_id);
    res.json(clients);
  });

  // Criar cliente (com tax_id)
  app.post('/api/clients', authenticateToken, (req, res) => {
    const result = clientSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ errors: result.error.format() });
    }

    const user = (req as any).user;
    const { name, email, phone, tax_id, address, notes } = result.data;

    const stmt = db.prepare(
      'INSERT INTO clients (company_id, name, email, phone, tax_id, address, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const resultDb = stmt.run(
      user.company_id,
      name,
      email || null,
      phone || null,
      tax_id || null,
      address || null,
      notes || null
    );
    res.json({ id: resultDb.lastInsertRowid, ...req.body });
  });

  // Excluir cliente (soft delete)
  app.delete('/api/clients/:id', authenticateToken, (req, res) => {
    const user = (req as any).user;
    const clientId = req.params.id;

    const stmt = db.prepare(`
      UPDATE clients 
      SET deleted_at = CURRENT_TIMESTAMP 
      WHERE id = ? AND company_id = ? AND deleted_at IS NULL
    `);
    const result = stmt.run(clientId, user.company_id);

    if (result.changes === 0) {
      return res.status(404).json({ message: 'Cliente não encontrado' });
    }

    res.json({ message: 'Cliente excluído com sucesso' });
  });

  // Exportar clientes para Excel (incluindo tax_id e notes)
  app.get('/api/clients/export', authenticateToken, async (req, res) => {
    try {
      const user = (req as any).user;

      interface ClientRow {
        name: string;
        email: string | null;
        phone: string | null;
        tax_id: string | null;
        address: string | null;
        notes: string | null;
        created_at: string;
      }

      const clients = db.prepare(`
        SELECT name, email, phone, tax_id, address, notes, created_at
        FROM clients
        WHERE company_id = ? AND deleted_at IS NULL
        ORDER BY name
      `).all(user.company_id) as ClientRow[];

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Clientes');

      worksheet.columns = [
        { header: 'Nome', key: 'name', width: 30 },
        { header: 'Email', key: 'email', width: 30 },
        { header: 'Telefone', key: 'phone', width: 20 },
        { header: 'CPF/CNPJ', key: 'tax_id', width: 20 },
        { header: 'Endereço', key: 'address', width: 40 },
        { header: 'Observações', key: 'notes', width: 30 },
        { header: 'Data de Cadastro', key: 'created_at', width: 20 },
      ];

      worksheet.addRows(clients);

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename=clientes.xlsx');

      await workbook.xlsx.write(res);
      res.end();
    } catch (error) {
      console.error('Erro ao exportar clientes para Excel:', error);
      res.status(500).json({ error: 'Erro interno ao exportar Excel' });
    }
  });

  // Relatório de clientes em PDF (moderno, incluindo tax_id e observações)
  app.get('/api/clients/report', authenticateToken, (req, res) => {
    console.log('📌 Rota /api/clients/report chamada');
    try {
      const user = (req as any).user;

      interface ClientReportRow {
        name: string;
        email: string | null;
        phone: string | null;
        tax_id: string | null;
        notes: string | null;
        created_at: string;
      }

      const clients = db.prepare(`
        SELECT name, email, phone, tax_id, notes, created_at
        FROM clients
        WHERE company_id = ? AND deleted_at IS NULL
        ORDER BY name
      `).all(user.company_id) as ClientReportRow[];

      const doc = new PDFDocument({ margin: 50, size: 'A4' });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'attachment; filename=clientes.pdf');

      doc.pipe(res);

      // Cabeçalho com cor
      doc.rect(0, 0, doc.page.width, 70).fill('#4f46e5');
      doc.fillColor('#ffffff').fontSize(24).font('Helvetica-Bold')
        .text('ServiçoJá', 50, 20);
      doc.fontSize(12).font('Helvetica')
        .text('Relatório de Clientes', 50, 50);

      // Linha de data
      doc.fillColor('#374151').fontSize(10).font('Helvetica')
        .text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 50, 90, { align: 'right' });

      let y = 120;

      // Cabeçalho da tabela (5 colunas)
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#1f2937');
      doc.text('Nome', 50, y);
      doc.text('Email', 150, y);
      doc.text('Telefone', 260, y);
      doc.text('CPF/CNPJ', 340, y);
      doc.text('Observações', 420, y);
      doc.strokeColor('#9ca3af').lineWidth(1).moveTo(50, y + 15).lineTo(550, y + 15).stroke();

      y += 25;
      doc.font('Helvetica').fontSize(9).fillColor('#4b5563');

      clients.forEach((client, index) => {
        if (y > 700) {
          doc.addPage();
          y = 50;
          doc.font('Helvetica-Bold').fontSize(10).fillColor('#1f2937');
          doc.text('Nome', 50, y);
          doc.text('Email', 150, y);
          doc.text('Telefone', 260, y);
          doc.text('CPF/CNPJ', 340, y);
          doc.text('Observações', 420, y);
          doc.strokeColor('#9ca3af').lineWidth(1).moveTo(50, y + 15).lineTo(550, y + 15).stroke();
          y += 25;
          doc.font('Helvetica').fontSize(9).fillColor('#4b5563');
        }

        // Fundo alternado
        if (index % 2 === 1) {
          doc.rect(45, y - 5, 515, 18).fill('#f3f4f6');
        }

        doc.fillColor('#111827');
        doc.text(client.name, 50, y, { width: 95 });
        doc.text(client.email || '-', 150, y, { width: 100 });
        doc.text(client.phone || '-', 260, y, { width: 70 });
        doc.text(client.tax_id || '-', 340, y, { width: 70 });
        doc.text(client.notes || '-', 420, y, { width: 120 });

        y += 20;
      });

      // Linha final
      doc.strokeColor('#9ca3af').lineWidth(1).moveTo(50, y - 5).lineTo(550, y - 5).stroke();

      // Total de clientes
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#111827');
      doc.text(`Total de clientes: ${clients.length}`, 450, y + 10, { align: 'right' });

      // Rodapé
      doc.fontSize(8).fillColor('#6b7280')
        .text('Documento gerado eletronicamente pelo sistema ServiçoJá.', 50, 750, { align: 'center' });

      doc.end();
    } catch (error) {
      console.error('❌ Erro ao gerar PDF de clientes:', error);
      res.status(500).json({ error: 'Erro interno ao gerar PDF' });
    }
  });

  // ========== ORDENS DE SERVIÇO ==========

  // Listar ordens com filtros opcionais
  app.get('/api/orders', authenticateToken, (req, res) => {
    const user = (req as any).user;
    const { status, client_id, startDate, endDate } = req.query;

    let sql = `
      SELECT so.*, c.name as client_name 
      FROM service_orders so 
      JOIN clients c ON so.client_id = c.id 
      WHERE so.company_id = ? AND so.deleted_at IS NULL
    `;
    const params: any[] = [user.company_id];

    // Filtro por status
    if (status && status !== 'all') {
      sql += ` AND so.status = ?`;
      params.push(status);
    }

    // Filtro por cliente
    if (client_id) {
      sql += ` AND so.client_id = ?`;
      params.push(Number(client_id));
    }

    // Filtro por período (data inicial e final)
    if (startDate && endDate) {
      sql += ` AND DATE(so.created_at) BETWEEN DATE(?) AND DATE(?)`;
      params.push(startDate, endDate);
    } else if (startDate) {
      sql += ` AND DATE(so.created_at) >= DATE(?)`;
      params.push(startDate);
    } else if (endDate) {
      sql += ` AND DATE(so.created_at) <= DATE(?)`;
      params.push(endDate);
    }

    sql += ` ORDER BY so.created_at DESC`;

    const orders = db.prepare(sql).all(...params);
    res.json(orders);
  });

  app.get('/api/orders/:id', authenticateToken, (req, res) => {
    const user = (req as any).user;
    const order = db.prepare(`
      SELECT so.*, c.name as client_name, c.email as client_email, c.phone as client_phone, c.address as client_address
      FROM service_orders so 
      JOIN clients c ON so.client_id = c.id 
      WHERE so.id = ? AND so.company_id = ?
    `).get(req.params.id, user.company_id) as any;

    if (!order) return res.status(404).json({ message: 'Order not found' });

    const items = db.prepare('SELECT * FROM service_items WHERE service_order_id = ?').all(order.id);
    res.json({ ...order, items });
  });

  // Rota de criação de ordem com validação Zod
  app.post('/api/orders', authenticateToken, (req, res) => {
    const result = orderSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ errors: result.error.format() });
    }

    const user = (req as any).user;
    const { client_id, description, notes, items } = result.data;

    const insertOrder = db.prepare('INSERT INTO service_orders (company_id, client_id, description, notes, total_amount) VALUES (?, ?, ?, ?, ?)');
    const insertItem = db.prepare('INSERT INTO service_items (company_id, service_order_id, description, quantity, unit_price, total_price, type) VALUES (?, ?, ?, ?, ?, ?, ?)');

    const transaction = db.transaction(() => {
      let totalAmount = 0;
      items.forEach((item) => {
        totalAmount += (item.quantity * item.unit_price);
      });

      const result = insertOrder.run(user.company_id, client_id, description, notes, totalAmount);
      const orderId = result.lastInsertRowid;

      items.forEach((item) => {
        insertItem.run(
          user.company_id,
          orderId,
          item.description,
          item.quantity,
          item.unit_price,
          item.quantity * item.unit_price,
          item.type
        );
      });

      return orderId;
    });

    try {
      const orderId = transaction();
      res.json({ id: orderId, message: 'Order created' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Error creating order' });
    }
  });

  // Rota de atualização de ordem (edição completa)
  app.put('/api/orders/:id', authenticateToken, (req, res) => {
    const result = orderSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ errors: result.error.format() });
    }

    const user = (req as any).user;
    const orderId = req.params.id;
    const { client_id, description, notes, items } = result.data;

    const existingOrder = db
      .prepare('SELECT id FROM service_orders WHERE id = ? AND company_id = ? AND deleted_at IS NULL')
      .get(orderId, user.company_id);
    if (!existingOrder) {
      return res.status(404).json({ message: 'Ordem não encontrada' });
    }

    const updateOrder = db.prepare(`
      UPDATE service_orders 
      SET client_id = ?, description = ?, notes = ?, total_amount = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ? AND company_id = ?
    `);
    const deleteItems = db.prepare('DELETE FROM service_items WHERE service_order_id = ?');
    const insertItem = db.prepare(`
      INSERT INTO service_items (company_id, service_order_id, description, quantity, unit_price, total_price, type) 
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const transaction = db.transaction(() => {
      const totalAmount = items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);
      updateOrder.run(client_id, description, notes, totalAmount, orderId, user.company_id);
      deleteItems.run(orderId);
      items.forEach((item) => {
        insertItem.run(
          user.company_id,
          orderId,
          item.description,
          item.quantity,
          item.unit_price,
          item.quantity * item.unit_price,
          item.type
        );
      });
    });

    try {
      transaction();
      res.json({ message: 'Ordem atualizada com sucesso' });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Erro ao atualizar ordem' });
    }
  });

  // Rota de atualização de status da ordem
  app.put('/api/orders/:id/status', authenticateToken, (req, res) => {
      const user = (req as any).user;
      const { status } = req.body;
      const stmt = db.prepare('UPDATE service_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND company_id = ?');
      const result = stmt.run(status, req.params.id, user.company_id);
      if (result.changes === 0) return res.status(404).json({ message: 'Order not found' });
      res.json({ message: 'Status updated' });
  });

  // Rota de exclusão de ordem (soft delete)
  app.delete('/api/orders/:id', authenticateToken, (req, res) => {
    const user = (req as any).user;
    const orderId = req.params.id;

    const stmt = db.prepare(`
      UPDATE service_orders 
      SET deleted_at = CURRENT_TIMESTAMP 
      WHERE id = ? AND company_id = ? AND deleted_at IS NULL
    `);
    const result = stmt.run(orderId, user.company_id);

    if (result.changes === 0) {
      return res.status(404).json({ message: 'Ordem não encontrada' });
    }

    res.json({ message: 'Ordem excluída com sucesso' });
  });

  // PDF individual de ordem (com formatação corrigida)
  app.get('/api/orders/:id/pdf', authenticateToken, (req, res) => {
    console.log('📌 Rota /api/orders/:id/pdf chamada para ordem', req.params.id);
    try {
      const user = (req as any).user;
      const orderId = req.params.id;

      const order = db.prepare(`
          SELECT so.*, c.name as client_name, c.email as client_email, c.phone as client_phone, c.address as client_address, co.name as company_name
          FROM service_orders so 
          JOIN clients c ON so.client_id = c.id 
          JOIN companies co ON so.company_id = co.id
          WHERE so.id = ? AND so.company_id = ?
        `).get(orderId, user.company_id) as any;

      if (!order) return res.status(404).json({ message: 'Order not found' });

      const items = db.prepare('SELECT * FROM service_items WHERE service_order_id = ?').all(order.id) as any[];

      const doc = new PDFDocument({ margin: 50, size: 'A4' });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=ordem-${orderId}.pdf`);

      doc.pipe(res);

      // Cabeçalho
      doc.rect(0, 0, doc.page.width, 70).fill('#4f46e5');
      doc.fillColor('#ffffff').fontSize(24).font('Helvetica-Bold')
        .text('ServiçoJá', 50, 20);
      doc.fontSize(12).font('Helvetica')
        .text('Ordem de Serviço #' + order.id, 50, 50);

      doc.fillColor('#374151').fontSize(10).font('Helvetica')
        .text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}`, 50, 90, { align: 'right' });

      let y = 120;

      // Cliente
      doc.fontSize(14).font('Helvetica-Bold').fillColor('#111827').text('Cliente', 50, y);
      y += 20;
      doc.fontSize(10).font('Helvetica').fillColor('#4b5563');
      doc.text(`Nome: ${order.client_name}`, 50, y);
      y += 15;
      doc.text(`Email: ${order.client_email || 'N/A'}`, 50, y);
      y += 15;
      doc.text(`Telefone: ${order.client_phone || 'N/A'}`, 50, y);
      y += 15;
      doc.text(`Endereço: ${order.client_address || 'N/A'}`, 50, y);
      y += 25;

      // Descrição
      doc.fontSize(14).font('Helvetica-Bold').fillColor('#111827').text('Descrição do Serviço', 50, y);
      y += 20;
      doc.fontSize(10).font('Helvetica').fillColor('#4b5563');
      doc.text(order.description, 50, y, { width: 500, align: 'justify' });
      const descriptionHeight = doc.heightOfString(order.description, { width: 500 });
      y += descriptionHeight + 15;

      // Observações
      if (order.notes) {
        doc.fontSize(14).font('Helvetica-Bold').fillColor('#111827').text('Observações', 50, y);
        y += 20;
        doc.fontSize(10).font('Helvetica').fillColor('#4b5563');
        doc.text(order.notes, 50, y, { width: 500, align: 'justify' });
        const notesHeight = doc.heightOfString(order.notes, { width: 500 });
        y += notesHeight + 15;
      }

      // Tabela de itens
      doc.fontSize(14).font('Helvetica-Bold').fillColor('#111827').text('Itens / Serviços', 50, y);
      y += 20;

      const col1 = 50, col2 = 300, col3 = 370, col4 = 450;

      doc.font('Helvetica-Bold').fontSize(10).fillColor('#1f2937');
      doc.text('Descrição', col1, y);
      doc.text('Qtd', col2, y);
      doc.text('Preço Unit.', col3, y);
      doc.text('Total', col4, y);
      doc.strokeColor('#9ca3af').lineWidth(1).moveTo(50, y + 15).lineTo(550, y + 15).stroke();
      y += 20;

      doc.font('Helvetica').fontSize(10).fillColor('#4b5563');

      items.forEach((item, index) => {
        if (y > 700) {
          doc.addPage();
          y = 50;
          doc.font('Helvetica-Bold').fontSize(10).fillColor('#1f2937');
          doc.text('Descrição', col1, y);
          doc.text('Qtd', col2, y);
          doc.text('Preço Unit.', col3, y);
          doc.text('Total', col4, y);
          doc.strokeColor('#9ca3af').lineWidth(1).moveTo(50, y + 15).lineTo(550, y + 15).stroke();
          y += 20;
          doc.font('Helvetica').fontSize(10).fillColor('#4b5563');
        }

        if (index % 2 === 1) {
          doc.rect(45, y - 5, 515, 18).fill('#f3f4f6');
        }

        doc.fillColor('#111827');
        doc.text(item.description, col1, y, { width: 200 });
        doc.text(item.quantity.toString(), col2, y);
        doc.text(`R$ ${item.unit_price.toFixed(2)}`, col3, y, { align: 'right' });
        doc.text(`R$ ${(item.quantity * item.unit_price).toFixed(2)}`, col4, y, { align: 'right' });

        y += 20;
      });

      doc.strokeColor('#9ca3af').lineWidth(1).moveTo(50, y - 5).lineTo(550, y - 5).stroke();
      y += 10;

      doc.font('Helvetica-Bold').fontSize(12).fillColor('#111827');
      doc.text(`Total: R$ ${order.total_amount.toFixed(2)}`, 450, y, { align: 'right' });

      // Rodapé (posição fixa, mas só se não estiver muito próximo do final)
      if (y < 700) {
        doc.fontSize(8).fillColor('#6b7280')
          .text('Documento gerado eletronicamente pelo sistema ServiçoJá.', 50, 750, { align: 'center' });
      } else {
        doc.addPage();
        doc.fontSize(8).fillColor('#6b7280')
          .text('Documento gerado eletronicamente pelo sistema ServiçoJá.', 50, 750, { align: 'center' });
      }

      doc.end();
    } catch (error) {
      console.error('❌ Erro ao gerar PDF da ordem:', error);
      res.status(500).json({ error: 'Erro interno ao gerar PDF' });
    }
  });

  // Dashboard Stats
  app.get('/api/dashboard', authenticateToken, (req, res) => {
    const user = (req as any).user;
    
    const totalClients = (db.prepare('SELECT count(*) as count FROM clients WHERE company_id = ? AND deleted_at IS NULL').get(user.company_id) as any).count;
    const openOrders = (db.prepare("SELECT count(*) as count FROM service_orders WHERE company_id = ? AND status = 'open' AND deleted_at IS NULL").get(user.company_id) as any).count;
    const inProgressOrders = (db.prepare("SELECT count(*) as count FROM service_orders WHERE company_id = ? AND status = 'in_progress' AND deleted_at IS NULL").get(user.company_id) as any).count;
    const finishedOrders = (db.prepare("SELECT count(*) as count FROM service_orders WHERE company_id = ? AND status = 'finished' AND deleted_at IS NULL").get(user.company_id) as any).count;
    const canceledOrders = (db.prepare("SELECT count(*) as count FROM service_orders WHERE company_id = ? AND status = 'canceled' AND deleted_at IS NULL").get(user.company_id) as any).count;
    const revenue = (db.prepare("SELECT sum(total_amount) as total FROM service_orders WHERE company_id = ? AND status = 'finished' AND deleted_at IS NULL").get(user.company_id) as any).total || 0;

    const stats = {
      totalClients,
      openOrders,
      inProgressOrders,
      finishedOrders,
      canceledOrders,
      revenue,
      monthlyData: [
        { month: 'Jan', orders: 0, revenue: 0 },
        { month: 'Fev', orders: 0, revenue: 0 },
        { month: 'Mar', orders: 0, revenue: 0 },
        { month: 'Abr', orders: 0, revenue: 0 },
        { month: 'Mai', orders: 0, revenue: 0 },
        { month: 'Jun', orders: 0, revenue: 0 },
      ],
      statusData: [] as { name: string; value: number }[],
      recentActivities: [] as { description: string; time: string }[],
    };

    stats.statusData = [
      { name: 'Abertas', value: stats.openOrders },
      { name: 'Em Andamento', value: stats.inProgressOrders },
      { name: 'Concluídas', value: stats.finishedOrders },
      { name: 'Canceladas', value: stats.canceledOrders },
    ];

    res.json(stats);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, 'dist')));
    
    // Handle SPA routing
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api')) {
        return res.status(404).json({ message: 'Not found' });
      }
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();