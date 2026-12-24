import { Dimension, STILL_DAYS, StockView } from "../../../lib/inventory-value"
import type { FileFormat } from "../../lib/store-data"
import type { Words } from "./words"

/**
 * "Valor del inventario", the sheet everything is downloaded from, and
 * Ajustes → Acceso a los datos.
 */

export const storeDataEs = {
  inventory: {
    title: "Valor del inventario",
    intro: "Cuántas prendas hay y cuánto entraría si se vendieran todas a los precios de hoy.",
    refresh: "Actualizar ahora",
    download: "Descargar",
    loadError: "No se pudo cargar el inventario.",

    hero: {
      title: "Ingreso potencial",
      filtered: "Ingreso potencial de lo filtrado",
      garments: (count: number, shown: string) =>
        count === 1
          ? "1 prenda para vender, a su precio de hoy"
          : `${shown} prendas para vender, a los precios de hoy`,
      toSell: "Para vender",
      inProducts: (count: number, shown: string) =>
        `en ${shown} ${count === 1 ? "producto" : "productos"}`,
      reserved: "Apartadas",
      reservedHint: "en pedidos sin enviar",
      stocked: "En bodega",
      stockedHint: "con las apartadas",
      average: "Precio promedio",
      averageHint: "por prenda",
    },
    notes: {
      sale: (less: string, full: string) =>
        `Hay productos en rebaja: son ${less} menos. A precio completo serían ${full}.`,
      drafts: (count: number, shown: string, value: string) =>
        `Incluye ${shown} ${count === 1 ? "prenda" : "prendas"} de productos que no están publicados (${value}).`,
      unpriced: (count: number, shown: string) =>
        count === 1
          ? "Hay 1 prenda sin precio: no suma al total."
          : `Hay ${shown} prendas sin precio: no suman al total.`,
      uncounted: (count: number, shown: string) =>
        count === 1
          ? "Hay 1 talla sin control de unidades: no se cuenta."
          : `Hay ${shown} tallas sin control de unidades: no se cuentan.`,
      meaning: "No incluye envíos ni resta lo que te costó la mercadería.",
    },

    searchLabel: "Buscar en el inventario",
    stockAria: "Qué mostrar",
    stock: {
      all: "Todo",
      in: "Con unidades",
      out: "Agotado",
      still: `Sin ventas en ${STILL_DAYS} días`,
    } as Record<StockView, string>,
    filtersAria: "Filtros",
    dimensions: {
      category: "Categoría",
      collection: "Colección",
      size: "Talla",
      tag: "Etiqueta",
      type: "Tipo",
      status: "Estado",
    } as Record<Dimension, string>,
    /** The option that leaves a filter off. */
    any: {
      category: "Todas las categorías",
      collection: "Todas las colecciones",
      size: "Todas las tallas",
      tag: "Todas las etiquetas",
      type: "Todos los tipos",
      status: "Cualquier estado",
    } as Record<Dimension, string>,
    /** What is filed under nothing. */
    none: {
      category: "Sin categoría",
      collection: "Sin colección",
      size: "Sin talla",
      tag: "Sin etiqueta",
      type: "Sin tipo",
      status: "Sin estado",
    } as Record<Dimension, string>,
    statuses: {
      published: "Publicado",
      draft: "Borrador",
      proposed: "Propuesto",
      rejected: "Rechazado",
    } as Record<string, string>,
    clear: "Quitar filtros",

    breakdown: {
      title: "Cómo se reparte",
      hint: "Tocá una barra para ver solo ese grupo.",
      measureAria: "Qué miden las barras",
      byValue: "Dinero",
      byUnits: "Prendas",
      units: (count: number, shown: string) => `${shown} ${count === 1 ? "prenda" : "prendas"}`,
      repeated: "Un producto que está en dos grupos cuenta en los dos.",
      showAll: (count: number) => `Ver los ${count}`,
      showLess: "Ver menos",
    },

    products: {
      title: "Productos",
      sortAria: "Ordenar por",
      sorts: {
        value: "Más dinero",
        units: "Más prendas",
        sold: "Menos vendidos",
      } as Record<string, string>,
      each: (price: string) => `${price} c/u`,
      sold: (count: number, shown: string) =>
        `${shown} ${count === 1 ? "vendida" : "vendidas"} en ${STILL_DAYS} días`,
      unsold: `Sin ventas en ${STILL_DAYS} días`,
      /** Of one that has not been in the store that long. */
      unsoldSince: (day: string) => `Sin ventas desde que entró, el ${day}`,
      noun: (count: number) => (count === 1 ? "producto" : "productos"),
      empty: "Nada con estos filtros",
      emptyDetail: "Quitá alguno para ver más.",
      nothing: "Todavía no hay productos",
    },

    /** The way in from the inventory pages. */
    link: {
      question: "¿Cuánto hay y cuánto vale?",
      hint: "El total de prendas y el ingreso potencial, por colección, categoría o talla.",
      open: "Ver valor",
      total: (count: number, shown: string, value: string) =>
        `${shown} ${count === 1 ? "prenda" : "prendas"} · ${value}`,
    },
  },

  download: {
    title: "Descargar estadísticas",
    titleInventory: "Descargar inventario",
    intro:
      "Ventas, pedidos, visitas, búsquedas, carritos sin terminar e inventario, en un solo archivo.",
    introInventory:
      "Todos los productos, tal como están ahora: colección, categorías, etiquetas, tallas, precios y unidades.",
    period: "Período",
    custom: "Elegir fechas",
    everything: "Todo",
    since: (day: string) => `Desde el ${day}, el primer día con datos.`,
    longest: (days: number) => `Últimos ${days} días`,
    from: "Desde",
    to: "Hasta",
    badDates: "Elegí las dos fechas, con la primera antes que la segunda.",
    format: "Formato",
    formats: {
      xlsx: {
        name: "Excel",
        detail: "Una hoja por tema. También abre en Google Sheets y Numbers.",
      },
      csv: { name: "CSV", detail: "Una sola tabla, con una línea por talla." },
      json: { name: "JSON", detail: "Para un programa o un agente de IA." },
    } as Record<FileFormat, { name: string; detail: string }>,
    customers: "Con nombres y teléfonos de clientes",
    customersHint: "Apagalo si vas a compartir el archivo con alguien más.",
    prepare: "Preparar archivo",
    download: "Descargar",
    preparing: "Preparando el archivo…",
    ready: "Listo",
    save: "Guardar",
    share: "Compartir",
    /** On an iPhone, where sharing is the only way to keep it. */
    shareHint: "Para dejarlo en el teléfono, elegí «Guardar en Archivos».",
    failed: "No se pudo preparar el archivo.",
    shareFailed: "No se pudo compartir. Probá con «Guardar».",
  },

  access: {
    title: "Acceso a los datos",
    intro:
      "Para que un agente de IA u otro programa consulte las ventas, las visitas, los pedidos y el inventario. Solo puede leer: no puede cambiar nada.",
    loadError: "No se pudo cargar.",

    keys: {
      title: "Claves",
      detail: "Una por cada agente o programa: así le quitás el acceso a uno sin tocar a los demás.",
      create: "Crear clave",
      empty: "Todavía no hay ninguna.",
      withCustomers: "Ve nombres y teléfonos",
      withoutCustomers: "Sin datos de clientes",
      created: (day: string) => `Creada el ${day}`,
      neverUsed: "Todavía no se usó",
      unusedLately: (days: number) => `Sin uso en ${days} días`,
      used: (ago: string) => `Último uso: ${ago}`,
      revoke: "Quitar",
      revokeAsk: (name: string) => `¿Quitarle el acceso a ${name}?`,
      revokeDetail: "La clave deja de funcionar en el momento y no se puede recuperar.",
      cancel: "Cancelar",
      revoked: "Listo, esa clave ya no funciona.",
      revokeFailed: "No se pudo quitar la clave.",
    },

    create: {
      title: "Nueva clave",
      name: "¿Para quién es?",
      nameExample: "Ej.: Agente de reportes",
      nameMissing: "Ponele un nombre para reconocerla después.",
      customers: "Puede ver nombres y teléfonos",
      customersHint:
        "De los pedidos y de los carritos sin terminar. Direcciones y correos no los ve nunca.",
      submit: "Crear clave",
      failed: "No se pudo crear la clave.",
      doneTitle: "Clave creada",
      once: "Copiala ahora: no se vuelve a mostrar.",
      care: "Quien tenga esta clave puede leer los datos de la tienda. Pasala solo a quien la va a usar.",
      copyKey: "Copiar clave",
      copyInstructions: "Copiar instrucciones para el agente",
      copied: "Copiado",
      copyFailed: "No se pudo copiar. Seleccioná el texto y copialo a mano.",
      done: "Listo",
      /** What is pasted to the agent, with everything it needs. */
      instructions: (url: string, key: string) =>
        [
          "Podés consultar los datos de mi tienda (Y2K Fit Honduras) por esta API. Es de solo lectura.",
          "",
          `Empezá por: GET ${url}`,
          `Encabezado en cada consulta: Authorization: Bearer ${key}`,
          "",
          `Esa primera respuesta lista las tablas que hay y explica cada columna. Cada tabla está en ${url}/<nombre>, por ejemplo ${url}/orders?preset=last_30_days`,
          "No compartas la clave ni la escribás en tus respuestas.",
        ].join("\n"),
    },

    address: {
      title: "Dirección de la API",
      detail: "La misma para todas las claves. Sin una, no responde.",
      copy: "Copiar",
    },

    download: {
      title: "Descargar a mano",
      detail: "Lo mismo que ve un agente, en un archivo.",
      everything: "Estadísticas",
      inventory: "Inventario",
    },

    saved: {
      title: "Copia guardada",
      detail:
        "Cada noche, a eso de las 3:30 a. m., lo del día pasa a la base de datos y ahí se queda.",
      days: "Estadísticas por día",
      visits: "Visitas, una por una",
      inventory: "Inventario de cada noche",
      count: {
        days: (count: number, shown: string) => `${shown} ${count === 1 ? "día" : "días"}`,
        visits: (count: number, shown: string) =>
          `${shown} ${count === 1 ? "visita" : "visitas"}`,
        inventory: (count: number, shown: string) =>
          `${shown} ${count === 1 ? "noche" : "noches"}`,
      },
      nothing: "Nada todavía",
      now: "Guardar ahora",
      done: "Guardado.",
      failed: "No se pudo guardar.",
    },
  },
}

export const storeDataEn: Words<typeof storeDataEs> = {
  inventory: {
    title: "Inventory value",
    intro: "How many garments there are and what they would bring in if all of them sold at today's prices.",
    refresh: "Refresh now",
    download: "Download",
    loadError: "Could not load the inventory.",

    hero: {
      title: "Potential revenue",
      filtered: "Potential revenue of what is filtered",
      garments: (count, shown) =>
        count === 1
          ? "1 garment to sell, at today's price"
          : `${shown} garments to sell, at today's prices`,
      toSell: "To sell",
      inProducts: (count, shown) => `in ${shown} ${count === 1 ? "product" : "products"}`,
      reserved: "Set aside",
      reservedHint: "in orders not shipped yet",
      stocked: "In the warehouse",
      stockedHint: "with the ones set aside",
      average: "Average price",
      averageHint: "per garment",
    },
    notes: {
      sale: (less, full) =>
        `Some products are on sale: that is ${less} less. At full price it would be ${full}.`,
      drafts: (count, shown, value) =>
        `Includes ${shown} ${count === 1 ? "garment" : "garments"} of products that are not published (${value}).`,
      unpriced: (count, shown) =>
        count === 1
          ? "1 garment has no price: it does not add to the total."
          : `${shown} garments have no price: they do not add to the total.`,
      uncounted: (count, shown) =>
        count === 1
          ? "1 size does not track its units: it is not counted."
          : `${shown} sizes do not track their units: they are not counted.`,
      meaning: "Does not include shipping or take off what the goods cost you.",
    },

    searchLabel: "Search the inventory",
    stockAria: "What to show",
    stock: {
      all: "All",
      in: "In stock",
      out: "Sold out",
      still: `No sales in ${STILL_DAYS} days`,
    },
    filtersAria: "Filters",
    dimensions: {
      category: "Category",
      collection: "Collection",
      size: "Size",
      tag: "Tag",
      type: "Type",
      status: "Status",
    },
    any: {
      category: "All categories",
      collection: "All collections",
      size: "All sizes",
      tag: "All tags",
      type: "All types",
      status: "Any status",
    },
    none: {
      category: "No category",
      collection: "No collection",
      size: "No size",
      tag: "No tag",
      type: "No type",
      status: "No status",
    },
    statuses: {
      published: "Published",
      draft: "Draft",
      proposed: "Proposed",
      rejected: "Rejected",
    },
    clear: "Clear filters",

    breakdown: {
      title: "How it splits",
      hint: "Tap a bar to see only that group.",
      measureAria: "What the bars measure",
      byValue: "Money",
      byUnits: "Garments",
      units: (count, shown) => `${shown} ${count === 1 ? "garment" : "garments"}`,
      repeated: "A product that is in two groups counts in both.",
      showAll: (count) => `Show all ${count}`,
      showLess: "Show less",
    },

    products: {
      title: "Products",
      sortAria: "Sort by",
      sorts: { value: "Most money", units: "Most garments", sold: "Least sold" },
      each: (price) => `${price} each`,
      sold: (_count, shown) => `${shown} sold in ${STILL_DAYS} days`,
      unsold: `No sales in ${STILL_DAYS} days`,
      unsoldSince: (day) => `No sales since it was added, ${day}`,
      noun: (count) => (count === 1 ? "product" : "products"),
      empty: "Nothing with these filters",
      emptyDetail: "Remove one to see more.",
      nothing: "No products yet",
    },

    link: {
      question: "How much is there, and what is it worth?",
      hint: "The total of garments and the potential revenue, by collection, category or size.",
      open: "See value",
      total: (count, shown, value) =>
        `${shown} ${count === 1 ? "garment" : "garments"} · ${value}`,
    },
  },

  download: {
    title: "Download statistics",
    titleInventory: "Download inventory",
    intro: "Sales, orders, visits, searches, unfinished carts and inventory, in a single file.",
    introInventory:
      "Every product as it is now: collection, categories, tags, sizes, prices and units.",
    period: "Period",
    custom: "Choose dates",
    everything: "Everything",
    since: (day) => `Since ${day}, the first day with data.`,
    longest: (days) => `Last ${days} days`,
    from: "From",
    to: "To",
    badDates: "Choose both dates, the first one before the second.",
    format: "Format",
    formats: {
      xlsx: { name: "Excel", detail: "One sheet per topic. Google Sheets and Numbers open it too." },
      csv: { name: "CSV", detail: "A single table, with one line per size." },
      json: { name: "JSON", detail: "For a program or an AI agent." },
    },
    customers: "With customers' names and phones",
    customersHint: "Turn it off if you are sharing the file with someone else.",
    prepare: "Prepare file",
    download: "Download",
    preparing: "Preparing the file…",
    ready: "Ready",
    save: "Save",
    share: "Share",
    shareHint: "To keep it on the phone, choose “Save to Files”.",
    failed: "Could not prepare the file.",
    shareFailed: "Could not share it. Try “Save”.",
  },

  access: {
    title: "Data access",
    intro:
      "So an AI agent or another program can look up sales, visits, orders and inventory. It can only read: it cannot change anything.",
    loadError: "Could not load.",

    keys: {
      title: "Keys",
      detail: "One per agent or program, so you can cut one off without touching the others.",
      create: "Create key",
      empty: "None yet.",
      withCustomers: "Sees names and phones",
      withoutCustomers: "No customer data",
      created: (day) => `Created on ${day}`,
      neverUsed: "Not used yet",
      unusedLately: (days) => `Not used in ${days} days`,
      used: (ago) => `Last used: ${ago}`,
      revoke: "Remove",
      revokeAsk: (name) => `Remove access for ${name}?`,
      revokeDetail: "The key stops working right away and cannot be recovered.",
      cancel: "Cancel",
      revoked: "Done, that key no longer works.",
      revokeFailed: "Could not remove the key.",
    },

    create: {
      title: "New key",
      name: "Who is it for?",
      nameExample: "E.g. Reports agent",
      nameMissing: "Give it a name so you can recognize it later.",
      customers: "Can see names and phones",
      customersHint: "Of orders and unfinished carts. It never sees addresses or emails.",
      submit: "Create key",
      failed: "Could not create the key.",
      doneTitle: "Key created",
      once: "Copy it now: it will not be shown again.",
      care: "Whoever has this key can read the store's data. Give it only to who will use it.",
      copyKey: "Copy key",
      copyInstructions: "Copy instructions for the agent",
      copied: "Copied",
      copyFailed: "Could not copy. Select the text and copy it by hand.",
      done: "Done",
      instructions: (url, key) =>
        [
          "You can look up my store's data (Y2K Fit Honduras) through this API. It is read-only.",
          "",
          `Start with: GET ${url}`,
          `Header on every request: Authorization: Bearer ${key}`,
          "",
          `That first answer lists the tables there are and explains every column. Each table is at ${url}/<name>, for example ${url}/orders?preset=last_30_days`,
          "Do not share the key or write it in your answers.",
        ].join("\n"),
    },

    address: {
      title: "API address",
      detail: "The same for every key. Without one, it does not answer.",
      copy: "Copy",
    },

    download: {
      title: "Download by hand",
      detail: "The same an agent sees, in a file.",
      everything: "Statistics",
      inventory: "Inventory",
    },

    saved: {
      title: "Saved copy",
      detail: "Every night, around 3:30 a.m., the day's data moves to the database and stays there.",
      days: "Statistics by day",
      visits: "Visits, one by one",
      inventory: "Inventory of each night",
      count: {
        days: (count, shown) => `${shown} ${count === 1 ? "day" : "days"}`,
        visits: (count, shown) => `${shown} ${count === 1 ? "visit" : "visits"}`,
        inventory: (count, shown) => `${shown} ${count === 1 ? "night" : "nights"}`,
      },
      nothing: "Nothing yet",
      now: "Save now",
      done: "Saved.",
      failed: "Could not save.",
    },
  },
}
