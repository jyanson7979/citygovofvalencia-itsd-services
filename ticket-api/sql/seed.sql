-- Default offices and categories (safe to run more than once)
INSERT INTO offices (name) VALUES
  ('CITY MAYOR''S OFFICE'),
  ('City Mayor''s Office - Administrative Division'),
  ('Agricultural and Biosystem Engineering Division'),
  ('Anti-Illegal Drug and Substance Abuse Division'),
  ('Barangay and Community Affairs Division'),
  ('Basic, Vocational and Technical Education Division'),
  ('Bids and Awards Committee Office'),
  ('City Nutrition and Human Physical Development Division'),
  ('City Tourism and Cultural Affairs Division'),
  ('City Library'),
  ('Internal Control and Audit Division'),
  ('Person With Disability Affairs Office Division'),
  ('Valencia City Youth Development Office Division'),
  ('Local And National Agencies Liaison Division'),
  ('Sports And Games Regulations Division'),
  ('Civil Security Division'),
  ('City Events Committee'),
  ('Gad Office'),
  ('Sanitation Team'),
  ('SANGGUNIANG PANLUNGSOD OFFICE')
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name) VALUES ('Hardware'), ('Software'), ('Web')
ON CONFLICT (name) DO NOTHING;

INSERT INTO sections (name) VALUES ('Hardware Section'), ('Software Section'), ('Web Section')
ON CONFLICT (name) DO NOTHING;
