INSERT INTO rooms (id, name, description, owner_id, owner_username, max_players, is_private, room_size)
VALUES
 ('10000000-0000-0000-0000-000000000001', 'Trivia Universitaria', 'Preguntas de cultura general y conocimiento universitario.', '00000000-0000-0000-0000-000000000000', 'Habbo University', 30, false, 12),
 ('10000000-0000-0000-0000-000000000002', 'Carrera del Campus', 'Carrera de rutas por el campus.', '00000000-0000-0000-0000-000000000000', 'Habbo University', 20, false, 15),
 ('10000000-0000-0000-0000-000000000003', 'Busqueda Bibliotecaria', 'Encuentra los libros escondidos.', '00000000-0000-0000-0000-000000000000', 'Habbo University', 20, false, 15)
ON CONFLICT (id) DO NOTHING;
