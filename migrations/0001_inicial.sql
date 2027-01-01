CREATE TABLE cache (
  clave TEXT PRIMARY KEY,
  contenido TEXT NOT NULL,
  vence_en INTEGER NOT NULL
);

-- periodo es un mes (2027-01) o un día (2027-01-31), en hora de Colombia.
CREATE TABLE consumo (
  periodo TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('tabla', 'itinerario')),
  consultas INTEGER NOT NULL CHECK (consultas >= 0),
  PRIMARY KEY (periodo, tipo)
);

CREATE TABLE bloqueos (
  clave TEXT PRIMARY KEY,
  vence_en INTEGER NOT NULL
);
