# GymSoft - Sistema de Gestión para Gimnasios

Aplicación web integral para la administración de socios, entrenadores, rutinas, membresías y pagos. El proyecto está contenerizado con **Docker** para garantizar su ejecución en cualquier sistema operativo sin configuraciones manuales de servidor o base de datos.

---

## Requisitos previos
* Tener instalado y en ejecución **Docker Desktop** (Windows/Mac) o **Docker Engine + Compose** (Linux).

---

## Guía de instalación y ejecución

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com
   cd gymsoft
   ```

2. **Configurar las variables de entorno:**
   Crea una copia del archivo `.env.example` con el nombre `.env`:
   * **En Windows (PowerShell):**
     ```powershell
     Copy-Item .env.example .env
     ```
   * **En Linux / Mac:**
     ```bash
     cp .env.example .env
     ```

3. **Construir y encender los contenedores:**
   ```bash
   docker compose up -d --build
   ```
   *(La base de datos `gymsoft` y sus tablas iniciales se crean automáticamente a partir de `database/gymsoft.sql`).*

4. **Acceder a la aplicación:**
   Abre tu navegador web y entra a:
   `http://localhost:8080`

---

## Credenciales de acceso al sistema (Administrador)

* **Usuario:** `admin`
* **Contraseña:** `admin123`

---

## Conexión a la Base de Datos (Opcional - MySQL Workbench)

Si se desea inspeccionar las tablas y registros directamente desde un cliente SQL:
* **Host:** `127.0.0.1`
* **Puerto:** `3307`
* **Base de datos:** `gymsoft`
* **Usuario:** `gymsoft_user`
* **Contraseña:** `ClaveSecreta123`

---

## Estructura del proyecto

```text
gymsoft/
├── api/                 # Endpoints REST en PHP (auth, socios, pagos, rutinas, etc.)
├── assets/              # Lógica frontend (app.js) y estilos (styles.css)
├── config/              # Conexión PDO a MySQL mediante variables de entorno
├── database/            # Script SQL inicial (gymsoft.sql)
├── .env.example         # Plantilla de variables de entorno
├── docker-compose.yml   # Orquestación de servicios web (PHP/Apache) y base de datos (MySQL 8)
├── Dockerfile           # Imagen del servidor web PHP 8.2 con extensiones MySQL
└── index.html           # Interfaz principal de la aplicación
```
