# Nuestras hijas

App web instalable en el móvil (PWA) para registrar y compartir en pareja el día a día de nuestras hijas:
tomas (pecho con cronómetro, biberón, sólidos), sueño, pañales, baños, temperatura, medicinas, salud
(síntomas, vacunas, citas), crecimiento (peso, altura, cabeza) y notas o hitos.

- **Hoy:** botones rápidos, cronómetros en marcha, "última toma/sueño/pañal" y la línea de tiempo del día.
- **Historial:** 7 días a 1 año, filtrable por tipo, con resumen diario.
- **Gráficas:** peso, altura, perímetro de cabeza y temperatura.
- **Ajustes:** hijas, código para invitar a la pareja, instrucciones de instalación.

Cada registro guarda quién lo hizo, y los cambios aparecen al momento en el móvil del otro.

## Probar en local

```bash
npm install
npm run dev
```

Sin configurar Supabase arranca en **modo demostración** (datos solo en ese navegador).

## Puesta en marcha

1. **Supabase (proyecto nuevo, separado de otros):** crea un proyecto, abre *SQL Editor* y ejecuta
   `supabase/schema.sql`. En *Authentication > URL Configuration* pon como *Site URL* la dirección
   donde se publique la app.
   - **Actualizaciones:** si la base de datos ya existía, ejecuta también los ficheros nuevos de
     `supabase/migrations/` (por ejemplo `20261225_sacaleches.sql`, que añade el sacaleches).
2. **Claves:** en *Project Settings > API* copia la *Project URL* y la clave *anon public*.
   - En local: copia `.env.example` a `.env.local` y rellénalo.
   - Para la versión publicada: están en `.env.production` (la clave *anon* es pública por diseño).
3. **Publicar:** en GitHub, *Settings > Pages > Source: GitHub Actions*. Cada push a `main` publica la app.
4. **Uso:** uno crea su cuenta y la familia; el otro crea su cuenta y elige *Tengo un código*
   (el código está en Ajustes).

La seguridad la pone la base de datos (Row Level Security): cada persona solo ve los datos de su familia.
La clave *anon* es pública por diseño; nunca uses la clave *service_role* en la app.

## Consultas de lactancia (e-lactancia.org)

La pestaña **Lactancia** busca en [e-lactancia.org](https://www.e-lactancia.org/) (APILAM) sin salir de la app.
Como e-lactancia no tiene API pública ni deja que otras webs le pregunten desde el navegador,
la app usa una Edge Function de Supabase como intermediario: `supabase/functions/elactancia/index.ts`.
Solo pregunta cuando alguien busca y no guarda ni copia su base de datos.

Para instalarla (una sola vez):

1. En el panel de Supabase del proyecto, ve a **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Ponle de nombre exactamente `elactancia`.
3. Borra el código de ejemplo, pega el contenido de `supabase/functions/elactancia/index.ts` y pulsa **Deploy function**.
4. Deja activada la opción **Verify JWT** (así solo la pueden usar quienes han iniciado sesión en la app).

Si la función no está instalada o e-lactancia cambia su web, la app muestra un enlace para buscar en internet.
