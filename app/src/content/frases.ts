// Frase del blog: cambia sola cada dos días.
// Cuando se cambia algo de la web, se añade una frase nueva ARRIBA del todo con la fecha del cambio:
// esa frase se enseña durante dos días y después vuelve la rotación normal.

export type Frase = { texto: string; fecha?: string };

export const frases: Frase[] = [
  { texto: "Un buen consejo abre la conversación; un paso claro la convierte en cliente.", fecha: "2026-12-11" },
  { texto: "Una web ligera se entiende antes y carga antes: quitar lo que sobra también es diseñar." },
  { texto: "Que tus clientes te encuentren igual en la web, en Google y en WhatsApp genera confianza." },
  { texto: "Revisar antes de publicar ahorra más disgustos que arreglar después." },
  { texto: "Quien conoce su isla sabe lo que buscan sus clientes: cuéntalo en tu web." },
  { texto: "La confianza se gana cumpliendo lo que prometes, no con ofertas de última hora." },
  { texto: "Un precio claro abre más puertas que una oferta complicada." },
  { texto: "Tu web se ve en muchos aparatos distintos: tiene que funcionar bien en todos." },
  { texto: "Una web seria no se mueve mientras la lees." },
  { texto: "Lo primero que ve tu cliente debe aparecer antes de que tenga tiempo de irse." },
  { texto: "Una reseña bien contestada convence más que diez sin respuesta." },
  { texto: "Tus mejores trabajos hablan por ti: enséñalos bien." },
  { texto: "Conocer a quien te visita es el primer paso para atenderle mejor." },
  { texto: "Una marca pequeña también puede decir algo grande: empieza por contar quién eres." },
  { texto: "Una web cómoda en el móvil se nota en cada detalle, no en un solo gesto." },
  { texto: "Una buena primera impresión empieza por cómo te presentas." },
  { texto: "Que te encuentren es el primer paso para que te elijan." },
  { texto: "Hablar el idioma de tu cliente es la primera forma de cuidarlo." },
  { texto: "Un buen proceso tranquiliza más que una buena promesa." },
  { texto: "Un nombre propio es una promesa. Cúmplela en cada detalle." },
  { texto: "Una web no es un gasto. Es el escaparate que nunca cierra." },
  { texto: "El buen diseño no grita. Se nota." },
  { texto: "Tus clientes te buscan en el móvil. Que te encuentren a la primera." },
  { texto: "Menos, pero mejor." },
  { texto: "Una marca clara vale más que mil anuncios." },
  { texto: "Si reservar cuesta, el cliente se va. Si es fácil, vuelve." },
  { texto: "La confianza se gana en los detalles." },
  { texto: "Primero se entiende. Después se admira." },
  { texto: "Un negocio pequeño también merece verse grande." },
  { texto: "Cada clic que ahorras es un cliente que ganas." },
];

const DAY = 86_400_000;

/** La frase que toca hoy: la más reciente durante sus dos primeros días; si no, una distinta cada dos días. */
export function fraseDeHoy(hoy = new Date()): string {
  const ultima = frases.find(f => f.fecha);
  if (ultima?.fecha) {
    const desde = (hoy.getTime() - new Date(`${ultima.fecha}T00:00:00`).getTime()) / DAY;
    if (desde >= 0 && desde < 2) return ultima.texto;
  }
  const turno = Math.floor(hoy.getTime() / (2 * DAY));
  return frases[turno % frases.length].texto;
}
