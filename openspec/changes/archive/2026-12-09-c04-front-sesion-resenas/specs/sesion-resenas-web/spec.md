# Sesión y reseñas del sitio público

## Purpose

Mostrar públicamente las reseñas de Cafetería Origen y permitir publicarlas desde una sesión confirmada, con recuperación del borrador ante errores.

## ADDED Requirements

### Requirement: Autor de sesión y representación segura

El sitio SHALL mostrar la identidad confirmada por F08 y habilitar la publicación solo para una sesión conocida como vigente. El formulario SHALL carecer de un campo editable de autor. Los autores, textos y avisos SHALL presentarse como texto bajo la CSP vigente.

#### Scenario: C04-CA-01 — Identidad y datos inertes al publicar

- **GIVEN** (Dado) el sitio con reseñas públicas que contienen texto de aspecto HTML y una sesión que pasa de anónima a autenticada
- **WHEN** (Cuando) se consulta la identidad, se inicia sesión y se publica desde el formulario
- **THEN** (Entonces) la interfaz habilita la publicación para la identidad devuelta por F08, envía texto y puntaje, y presenta el autor devuelto por F07
- **AND** (Y) la identidad, los autores, los textos y los mensajes se muestran de forma literal y no se convierten en marcado

### Requirement: Identidad inicial y credenciales del sitio

El sitio SHALL consultar `yo` mediante C01 y distinguir sesión confirmada, anonimato confirmado e identidad aún sin confirmar. SHALL enviar `login` con las credenciales originales en variables y actualizar la identidad solo desde un resultado válido de F08. SHALL limpiar la contraseña tras un intento completado.

#### Scenario: C04-CA-02 — Consulta inicial, inicio de sesión y error controlado

- **GIVEN** (Dado) una recarga con sesión vigente o anónima y un formulario de acceso con credenciales válidas o rechazadas
- **WHEN** (Cuando) se consulta `yo` o se envía el acceso con valores que pueden contener espacios significativos
- **THEN** (Entonces) la sesión vigente restaura la identidad y `yo: null` ofrece iniciar sesión. El login transmite los valores originales en variables separadas y muestra la identidad confirmada
- **AND** (Y) un rechazo no se declara éxito y muestra el mensaje público, incluido el bloqueo temporal de S26 cuando corresponda. Una consulta de identidad fallida distingue la incertidumbre del anonimato y ofrece reintentar. La lista pública sigue disponible

### Requirement: Cierre de sesión y reconciliación de identidad

El sitio SHALL serializar las mutaciones de sesión y publicación en la vista. SHALL cerrar sesión por F08 y deshabilitar la publicación cuando el cierre se confirme o la identidad sea incierta. Ante un resultado incierto, SHALL consultar `yo` sin repetir la mutación y permitir reintentar la lectura de identidad si falla.

#### Scenario: C04-CA-03 — Cierre confirmado, intentos simultáneos y estado incierto

- **GIVEN** (Dado) una sesión vigente y un borrador abierto
- **WHEN** (Cuando) se solicita el cierre de sesión, se repite el comando mientras está pendiente o se recibe una respuesta inválida o un fallo de red
- **THEN** (Entonces) durante el intento se cursa una sola mutación y se impide publicar. Un `logout: true` recibido con `ok: true` vuelve al estado anónimo y bloquea la publicación
- **AND** (Y) un fallo incierto informa el problema y solicita `yo` para conocer el estado efectivo. La lista pública permanece utilizable y el borrador sigue disponible en la página

### Requirement: Reseñas públicas paginadas e históricos

El sitio SHALL leer `resenas` mediante C01 aun sin sesión, respetar los límites S28 y mantener el orden de F07. SHALL omitir la presentación de los datos nulos sin inventar autor, texto, puntaje ni fecha. SHALL conservar la última lista válida ante un fallo y ofrecer reintentar la página afectada.

#### Scenario: C04-CA-04 — Carga pública, continuación y recuperación

- **GIVEN** (Dado) reseñas recientes e históricas, algunas con campos nulos y páginas que pueden contener IDs ya mostrados
- **WHEN** (Cuando) se abre el sitio sin sesión, se pide la siguiente página o se reintenta tras un fallo
- **THEN** (Entonces) se cargan páginas consecutivas de 20 desde cero en el orden de F07, se mantiene la primera aparición de cada ID y se detiene la lectura al recibir una página corta o alcanzar el límite de desplazamiento
- **AND** (Y) un fallo mantiene las reseñas y el desplazamiento anterior. Una primera consulta fallida se distingue de una lista vacía y las reseñas nulas se muestran sin suplir datos históricos

### Requirement: Publicación confirmada con texto original

El formulario SHALL enviar `crearResena` mediante C01 con el texto original válido de 1 a 500 puntos de código Unicode y puntaje entero de 1 a 5. SHALL vaciar el borrador y renovar la primera página solo después de confirmar el alta. F07 conserva la validación y la autorización definitivas.

#### Scenario: C04-CA-05 — Validación inicial y publicación confirmada

- **GIVEN** (Dado) una sesión vigente y un borrador con texto Unicode, espacios significativos y un puntaje elegido
- **WHEN** (Cuando) se envían valores válidos, entradas fuera de rango o dos envíos antes de la primera respuesta
- **THEN** (Entonces) cada intento válido cursa una sola mutación con el texto original y el puntaje como entero, y una entrada inválida se informa sin publicar
- **AND** (Y) al confirmar el alta se muestra el éxito y se inicia una nueva lectura desde el desplazamiento cero. Una segunda página atrasada queda descartada y un fallo de refresco no revierte la confirmación ni borra la lista vigente

### Requirement: Recuperación del borrador ante errores de publicación

El sitio SHALL conservar texto y puntaje ante una mutación rechazada o incierta. Si F07 responde `UNAUTHENTICATED`, SHALL retirar la habilitación de publicación y ofrecer iniciar sesión. SHALL permitir corregir y reenviar manualmente y nunca volver a publicar por su cuenta.

#### Scenario: C04-CA-06 — Sesión vencida, error de dominio o respuesta incierta

- **GIVEN** (Dado) una sesión que vence durante la edición o una publicación que recibe un error de dominio, errores con datos parciales, una respuesta inválida o un fallo de red
- **WHEN** (Cuando) se termina el intento
- **THEN** (Entonces) el sitio presenta un mensaje controlado, mantiene el texto y el puntaje y no incorpora una reseña sin confirmar
- **AND** (Y) ante `UNAUTHENTICATED` presenta el acceso y conserva el borrador para un nuevo envío explícito tras volver a iniciar sesión. Ante un resultado incierto indica que se debe verificar si la reseña fue publicada antes de reintentar

### Requirement: Convivencia con catálogo, pedidos y transporte vigente

El sitio SHALL mantener catálogo, carrito y creación de pedidos mientras migra sesión y reseñas a C01. SHALL conservar la carga de módulos del mismo origen, los controles de F01, F07 y F08 y los contratos REST de servidor durante la transición.

#### Scenario: C04-CA-07 — Publicación GraphQL y compatibilidad del sitio

- **GIVEN** (Dado) el menú de C02, un pedido de C03 y la sección de reseñas
- **WHEN** (Cuando) se consulta, autentica o publica desde el sitio
- **THEN** (Entonces) las lecturas y mutaciones de sesión y reseñas usan el cliente común, con operaciones nombradas, variables separadas y credenciales same-origin
- **AND** (Y) el pedido conserva su resultado e ID público. El catálogo y el carrito siguen operativos. El sitio no usa los endpoints REST de sesión o reseñas ni pide un token REST para esas operaciones
