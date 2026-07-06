# Ciudadanía English Coach 🇺🇸

Aplicación web **gratuita** para preparar el **examen de ciudadanía de Estados Unidos** (naturalización / USCIS), pensada para hispanohablantes. Cubre las **128 preguntas** de civismo (versiones 2008 y 2025), la parte de inglés y un simulador de la entrevista real.

🌐 **Sitio en vivo:** [examencitizen.us](https://examencitizen.us)

## Características

| Sección | Qué hace |
|---|---|
| 📚 **Práctica** | Cada pregunta como mini-examen: **3 opciones**, valida tu elección y muestra la respuesta correcta con explicación en español y audio. |
| 🃏 **Tarjetas** | Flashcards que se voltean pregunta ⇄ respuesta. |
| 📝 **Examen** | Simulacros 2008 (10 preg.), 2025 (20 preg.) y repaso total. Responde por **elección múltiple** o **escribiendo/dictando**. Calificación con desglose por categoría y aprobado/reprobado. |
| 🎤 **Entrevista** | Simulador con un oficial de USCIS (civismo, N-400, inglés y completa). Respondes **hablando** (🎤), **escribiendo** o por **elección múltiple**; el oficial reacciona y al final te da tu resultado. |
| 📋 **Proceso** | Guía de 8 pasos, comparación de versiones, documentos necesarios y frases útiles en inglés. |
| 🔍 **Lista** | Buscador de las 128 preguntas con filtros por categoría y versión. |

Otras funciones: lectura en voz alta en inglés (`speechSynthesis`), dictado por voz donde el navegador lo permite (`SpeechRecognition`), progreso guardado en el dispositivo (`localStorage`) e instalable como app (PWA).

## Estructura del proyecto

```
.
├── index.html            # Estructura de la página
├── css/
│   └── styles.css        # Estilos
├── js/
│   ├── data.js           # Banco de preguntas (QS, N400_QS, ENG_SENTENCES)
│   └── app.js            # Lógica de la aplicación
├── manifest.webmanifest  # Metadatos PWA (instalable)
├── .nojekyll             # Sirve los archivos tal cual en GitHub Pages
└── CNAME                 # Dominio personalizado (examencitizen.us)
```

No requiere instalación ni build: es HTML, CSS y JavaScript puro que funciona directo en el navegador.

## Ejecutar localmente

Abre `index.html` en tu navegador, o sirve la carpeta con un servidor estático:

```bash
python3 -m http.server 8000
# luego abre http://localhost:8000
```

## Publicación (GitHub Pages)

El sitio se publica desde la rama `main` (carpeta raíz) con **Settings → Pages**. El archivo `CNAME` apunta al dominio `examencitizen.us`.

## Aviso

Herramienta de estudio no oficial. Las preguntas y respuestas se basan en el material público de USCIS. Verifica siempre la información oficial en [uscis.gov](https://www.uscis.gov). Las respuestas que dependen de tu estado o distrito (senadores, gobernador, representante, capital) debes confirmarlas para tu ubicación.
