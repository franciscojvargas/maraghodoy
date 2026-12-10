/**
 * `<script type="application/ld+json">` con el JSON escapado. `JSON.stringify`
 * no escapa "<": un dato que llevara "</script>" cerraría la etiqueta y lo que
 * viniera detrás se interpretaría como HTML. Hoy todo sale de ficheros del
 * repo, pero los nombres de un lineup se copian de carteles y de webs ajenas;
 * con "<" el JSON es el mismo y no hay forma de salirse del script.
 */
export default function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
