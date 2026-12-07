import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';

const router = Router();

const MESAJ_ESEC = 'Email sau parolă greșite.';

// Hash folosit doar ca sa dureze la fel cand emailul nu exista (vezi sectiunea 6).
const HASH_FALS = bcrypt.hashSync('parola-inexistenta', 10);

// POST /api/auth/inregistrare
router.post('/inregistrare', async (req, res) => {
  const { email, parola } = req.body ?? {};

  if (typeof email !== 'string' || !email.includes('@')) {
    return res.status(400).json({ eroare: 'Emailul lipsește sau nu conține @.' });
  }
  if (typeof parola !== 'string' || parola.length < 8) {
    return res.status(400).json({ eroare: 'Parola trebuie să aibă cel puțin 8 caractere.' });
  }

  const emailCurat = email.trim().toLowerCase();
  const hash = await bcrypt.hash(parola, 10);

  try {
    const [rezultat] = await pool.query(
      'INSERT INTO utilizatori (email, parola_hash) VALUES (?, ?)',
      [emailCurat, hash]
    );
    res.status(201).json({ id: String(rezultat.insertId), email: emailCurat });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ eroare: 'Există deja un cont cu acest email.' });
    }
    throw error;
  }
});

// POST /api/auth/autentificare
router.post('/autentificare', async (req, res) => {
  const { email, parola } = req.body ?? {};

  if (typeof email !== 'string' || typeof parola !== 'string') {
    return res.status(401).json({ eroare: MESAJ_ESEC });
  }

  const [randuri] = await pool.query(
    'SELECT id, email, parola_hash FROM utilizatori WHERE email = ?',
    [email.trim().toLowerCase()]
  );
  const utilizator = randuri[0];

  // Se ruleaza compare si cand emailul nu exista, ca durata sa nu tradeze nimic.
  const corecta = await bcrypt.compare(parola, utilizator ? utilizator.parola_hash : HASH_FALS);

  // Un singur if, un singur mesaj pentru ambele situatii de esec.
  if (!utilizator || !corecta) {
    return res.status(401).json({ eroare: MESAJ_ESEC });
  }

  const token = jwt.sign(
    { sub: String(utilizator.id), email: utilizator.email },
    process.env.JWT_SECRET,
    { expiresIn: '2h' }
  );

  res.json({ token, email: utilizator.email });
});

export default router;
