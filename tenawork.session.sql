-- SELECT * FROM users

-- UPDATE users
-- SET password = '$2b$12$FXCM.wwdZS9v1WL3HuueOOTfx.S0XfO4pQtPYH5ip15baEflDztqC'
-- WHERE email = 'learner3230@gmail.com'
-- RETURNING id, email;


UPDATE users
SET role = 'ADMIN',
    admin_role = 'super_admin'
WHERE email = 'jemalfiragos@gmail.com'
RETURNING id, email, role, admin_role;
