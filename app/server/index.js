import express from 'express';
import cors from 'cors';
import { pool } from './db.js';
import { jurnal } from './jurnal.js';
import statistici from './rute/statistici.js';
import jurnalRute from './rute/jurnal.js';
import auth from './rute/auth.js';
import { cereToken } from './autentificare.js';

const app = express();

app.use((req, res, next) => {
  console.log(req.method, req.originalUrl);
  next();
});

app.use(jurnal); 
app.use(cors());
app.use(express.json());

app.all('/api/ecou/:id', (req, res) => {
  res.json({ params: req.params, query: req.query, body: req.body });
});

app.get('/api/destinatii/caut', async (req, res) => {
  const { oras } = req.query;
  const [randuri] = await pool.query(
    'SELECT id, oras, tara, zile, vizitat FROM destinatii WHERE oras = ?',
    [oras]
  );
  res.json(
    randuri.map((d) => ({
      ...d,
      id: String(d.id),
      vizitat: Boolean(d.vizitat),
    }))
  );
});

app.get('/api/destinatii', async (req, res) => {
  const [randuri] = await pool.query(
    'SELECT id, oras, tara, zile, vizitat FROM destinatii ORDER BY id'
  );
  res.json(
    randuri.map((d) => ({
      ...d,
      id: String(d.id),
      vizitat: Boolean(d.vizitat),
    }))
  );
});

app.post('/api/destinatii', cereToken, async (req, res) => {
  const { oras, tara, zile } = req.body;

  if (
    typeof oras !== 'string' ||
    oras.trim() === '' ||
    typeof tara !== 'string' ||
    tara.trim() === '' ||
    typeof zile !== 'number' ||
    !Number.isInteger(zile) ||
    zile < 1 ||
    zile > 30
  ) {
    return res.status(400).json({ eroare: 'Date invalide.' });
  }

  const [rezultat] = await pool.query(
    'INSERT INTO destinatii (oras, tara, zile, vizitat) VALUES (?, ?, ?, ?)',
    [oras.trim(), tara.trim(), zile, false]
  );

  res.status(201).json({
    id: String(rezultat.insertId),
    oras: oras.trim(),
    tara: tara.trim(),
    zile,
    vizitat: false,
  });
});

app.patch('/api/destinatii/:id', cereToken, async (req, res) => {
  const { id } = req.params;
  const { vizitat } = req.body;

  if (typeof vizitat !== 'boolean') {
    return res.status(400).json({ eroare: 'Câmpul vizitat trebuie să fie boolean.' });
  }

  const [rezultat] = await pool.query(
    'UPDATE destinatii SET vizitat = ? WHERE id = ?',
    [vizitat, id]
  );

  if (rezultat.affectedRows === 0) {
    return res.status(404).json({ eroare: 'Destinația nu există.' });
  }

  const [randuri] = await pool.query(
    'SELECT id, oras, tara, zile, vizitat FROM destinatii WHERE id = ?',
    [id]
  );

  const d = randuri[0];
  res.json({
    ...d,
    id: String(d.id),
    vizitat: Boolean(d.vizitat),
  });
});

app.delete('/api/destinatii/:id', cereToken, async (req, res) => {
  const [rezultat] = await pool.query('DELETE FROM destinatii WHERE id = ?', [req.params.id]);

  if (rezultat.affectedRows === 0) {
    return res.status(404).json({ eroare: 'Destinația nu există.' });
  }

  res.status(204).end();
});

app.use('/api/auth', auth);
app.use('/api/statistici', statistici);
app.use('/api/jurnal', jurnalRute);

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`API pornit pe http://localhost:${port}`);
});