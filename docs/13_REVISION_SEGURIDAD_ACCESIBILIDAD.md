# Revisión de seguridad y accesibilidad (fase 7)

Fecha: 22/12/2026. Antes del mes real de prueba, que empieza el lunes 4 de enero de 2027.

## Resumen

- **Seguridad:** no hay ningún fallo que deje ver o cambiar tus datos a otra persona. Las reglas de la nube están bien hechas. Hay tres mejoras pequeñas, ninguna urgente.
- **Accesibilidad:** había fallos de contraste en el modo oscuro y detalles para VoiceOver. Están corregidos en el [PR 1](https://github.com/Felez20/5duros/pull/1).

## Seguridad: lo comprobado

| Punto | Resultado |
| --- | --- |
| Reglas de acceso de la nube (Supabase) | Correctas. Cada cuenta solo lee y cambia sus propias filas, y además solo tu correo confirmado puede guardar nada. Nadie puede borrar filas desde la app. |
| Lista de correos permitidos | Nadie puede leerla ni cambiarla desde fuera, porque está bloqueada por las reglas de acceso. |
| Clave que va dentro de la app | Es la clave pública prevista para eso. La clave secreta no está en la app; solo la usan la copia nocturna y los avisos, en el servidor. |
| Servicio de avisos | Solo responde a la tarea diaria (con una contraseña interna) o a una sesión válida, y entonces solo avisa a esa cuenta. |
| Copia nocturna | Cifrada con tu contraseña de copias (AES-256) y guardada en un repositorio privado. |
| Bibliotecas que usa la app | 0 vulnerabilidades conocidas (npm audit). |
| Conexiones | Siempre por HTTPS. Sin publicidad ni analítica. |
| Bloqueo con Face ID | Funciona como se diseñó: es una barrera para quien coja el móvil desbloqueado. Por defecto pide Face ID tras 1 minuto fuera de la app (el documento proponía 5; se cambia en Ajustes › Bloqueo). |

## Seguridad: mejoras propuestas

1. **Limpiar permisos sobrantes en la base de datos.** Algunas tablas conservan permisos de fábrica que la app no usa (por ejemplo, vaciar una tabla entera). Hoy no se pueden usar desde fuera, pero quitarlos es más limpio. Es un cambio en la nube y espera tu visto bueno.
2. **Cerrar el registro de cuentas nuevas** (opcional). Cualquiera puede crear una cuenta, aunque no puede guardar ni ver nada. Si solo vas a usarla tú, se puede desactivar en Supabase › Authentication › Sign In / Providers › «Allow new users to sign up».
3. **Comprobar contraseñas filtradas.** Supabase lo avisa, pero solo está disponible en los planes de pago. Con el plan gratuito basta con usar una contraseña larga y única.

## Accesibilidad: lo comprobado

Herramienta automática axe en iPhone, ordenador y pantalla muy estrecha, en modo claro y oscuro, más pruebas con teclado.

| Problema | Estado |
| --- | --- |
| Modo oscuro: el rojo de pestañas, «Borrar datos» y botones no tenía contraste suficiente | Corregido |
| iPhone: faltaba marcar la zona principal y el título de Apuntar para VoiceOver | Corregido |
| Ventanas: el foco no entraba al abrirlas ni volvía al cerrarlas | Corregido |
| Campos sin nombre para VoiceOver y columnas ①②④⑤ sin explicar | Corregido |
| Tabla del año no se podía desplazar con teclado | Corregido |
| Orden de títulos en Apuntar (salta de nivel) | Menor, pendiente |
| Pellizcar para ampliar | Funciona |

## Qué falta

- Que apruebes y publiques el PR 1.
- Que decidas sobre la mejora de seguridad 1 (y, si quieres, la 2).
- Durante el mes de prueba: probar con VoiceOver y con el texto grande del iPhone si lo usas.
