import { useState, useEffect } from 'react';
import { getNevizitate, totalZile, adaugaDestinatie } from './utils/destinatii.js';
import { getDestinatii, patchVizitat, postDestinatie, stergeDestinatie } from './api/destinatii.js';
import { citesteSesiune, scrieSesiune, stergeSesiune } from './sesiune.js';

import PanouStatistici from './components/PanouStatistici.jsx';
import Rezumat from './components/Rezumat.jsx';
import FormularDestinatie from './components/FormularDestinatie.jsx';
import ListaDestinatii from './components/ListaDestinatii.jsx';
import Cautare from './components/Cautare.jsx';
import PaginaAutentificare from './components/PaginaAutentificare.jsx';
import BaraCont from './components/BaraCont.jsx';
import './App.css';

// Transforma eroarea unei operatii de scriere intr-un rand de text pentru pagina.
function explica(error) {
  if (error.message.includes('401')) {
    return 'Serverul a refuzat operația: sesiunea nu este valabilă.';
  }
  return `Operația nu a reușit: ${error.message}`;
}

export default function App() {
  const [sesiune, setSesiune] = useState(citesteSesiune);
  const [destinatii, setDestinatii] = useState([]);
  const [incarcare, setIncarcare] = useState(true);
  const [eroare, setEroare] = useState(null);
  // Stare separata pentru erorile de scriere: un 401 nu trebuie sa ascunda lista.
  const [eroareOperatie, setEroareOperatie] = useState(null);
  const [seTrimite, setSeTrimite] = useState(false);
  const [textCautare, setTextCautare] = useState('');

  useEffect(() => {
    async function incarca() {
      setIncarcare(true);
      try {
        const lista = await getDestinatii();
        setDestinatii(lista);
      } catch (err) {
        setEroare(err.message);
      } finally {
        setIncarcare(false);
      }
    }
    incarca();
  }, []);

  // ----- sesiunea -----

  function schimbaSesiune(noua) {
    if (noua) {
      scrieSesiune(noua);
    } else {
      stergeSesiune();
    }
    setSesiune(noua);
    setEroareOperatie(null);
  }

  function handleIntrare(token, email) {
    schimbaSesiune({ rol: 'utilizator', email, token });
  }

  function handleVizitator() {
    schimbaSesiune({ rol: 'vizitator' });
  }

  function handleIesire() {
    schimbaSesiune(null);
  }

  // ----- operatiile de scriere -----

  async function handleToggle(id) {
    const destinatie = destinatii.find((d) => d.id === id);
    if (!destinatie) return;

    try {
      const salvata = await patchVizitat(id, !destinatie.vizitat, sesiune.token);
      setDestinatii((curent) => curent.map((d) => (d.id === id ? salvata : d)));
      setEroareOperatie(null);
    } catch (err) {
      setEroareOperatie(explica(err));
    }
  }

  async function handleAdd(nouaDestinatie) {
    setSeTrimite(true);
    try {
      const salvata = await postDestinatie(nouaDestinatie, sesiune.token);
      setDestinatii((curent) => adaugaDestinatie(curent, salvata));
      setEroareOperatie(null);
    } catch (err) {
      setEroareOperatie(explica(err));
    } finally {
      setSeTrimite(false);
    }
  }

  async function handleSterge(id) {
    try {
      await stergeDestinatie(id, sesiune.token);
      // Se scoate din lista numai dupa ce serverul a confirmat.
      setDestinatii((curent) => curent.filter((d) => d.id !== id));
      setEroareOperatie(null);
    } catch (err) {
      setEroareOperatie(explica(err));
    }
  }

  // Intoarcerea devreme vine dupa toate hook-urile.
  if (!sesiune) {
    return <PaginaAutentificare onIntrare={handleIntrare} onVizitator={handleVizitator} />;
  }

  const autentificat = sesiune.rol === 'utilizator';

  const total = destinatii.length;
  const nevizitate = getNevizitate(destinatii).length;
  const zile = totalZile(getNevizitate(destinatii));

  const text = textCautare.trim().toLowerCase();
  const afisate = destinatii.filter(
    (d) =>
      d.oras.toLowerCase().includes(text) ||
      d.tara.toLowerCase().includes(text)
  );

  return (
    <main>
      <h1>City Explorer</h1>

      <BaraCont sesiune={sesiune} onIesire={handleIesire} />

      <PanouStatistici />

      <Rezumat total={total} nevizitate={nevizitate} zile={zile} />

      {autentificat ? (
        <FormularDestinatie onAdd={handleAdd} seTrimite={seTrimite} />
      ) : (
        <p className="doar-citire">Ești conectat ca vizitator: pentru a adăuga, marca sau șterge destinații este nevoie de cont.</p>
      )}

      {eroareOperatie && <p className="stare eroare">{eroareOperatie}</p>}

      <Cautare valoare={textCautare} onChange={setTextCautare} />

      {incarcare && <p className="stare">Se încarcă destinațiile...</p>}
      {eroare && <p className="stare eroare">Nu am putut încărca datele: {eroare}</p>}

      {!incarcare && !eroare && destinatii.length === 0 && (
        <p className="gol">Nu există nicio destinație.{autentificat && ' Adaugă prima din formular.'}</p>
      )}

      {!incarcare && !eroare && destinatii.length > 0 && afisate.length === 0 && (
        <p className="gol">Niciun rezultat pentru „{textCautare}”.</p>
      )}

      {!incarcare && !eroare && destinatii.length > 0 && afisate.length > 0 && (
        <ListaDestinatii
          destinatii={afisate}
          onToggle={handleToggle}
          onSterge={handleSterge}
          autentificat={autentificat}
        />
      )}
    </main>
  );
}
