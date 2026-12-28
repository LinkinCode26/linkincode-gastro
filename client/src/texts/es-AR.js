// Todo lo que lee el comerciante. Los overrides por tenant (terminology) se aplican encima.
export default {
  escandallo: 'Costo de cada plato',
  merma: 'Lo que se pierde',
  despostes: 'Recortes de carne',
  stockTeoricoVsFisico: 'Debería haber / Hay',
  importarCsv: 'Cargar planilla de tu caja',
  foodCost: 'Cuánto se va en insumos',
  roles: {
    owner: 'Dueño o gerente',
    chef: 'Jefe de cocina',
    stockManager: 'Depósito',
    cashier: 'Cajero o mostrador'
  },
  estados: {
    healthy: 'Saludable',
    tight: 'Margen ajustado',
    review: 'Revisar costos',
    critical: 'Alerta crítica'
  },
  app: {
    home: 'Inicio',
    branch: 'Sucursal',
    shift: 'Turno',
    logout: 'Salir',
    loading: 'Cargando…',
    retry: 'Reintentar',
    activeModules: 'Módulos activos',
    noModules: 'Todavía no hay módulos activos para tu usuario.',
    navigation: 'Navegación principal',
    quickNav: 'Navegación rápida',
    toggleMenu: 'Mostrar u ocultar el menú lateral',
    closeMenu: 'Cerrar menú',
    close: 'Cerrar',    
    menu: 'Menú',
    tagline: 'Ecosistema Modular - Argentina',
    sections: {
      margin: 'GastroMargin (costos)',
      flow: 'GastroFlow (operativo)',
      loyal: 'GastroLoyal (clientes)'
    },
    short: { margin: 'Margin', flow: 'Flow', loyal: 'Loyal' }
  },
  auth: {
    title: 'Ingresá a tu cuenta',
    pitch: 'Costos, stock y clientes de tu local, en un solo lugar.',
    email: 'Correo',
    password: 'Contraseña',
    pin: 'PIN de turno',
    tabPassword: 'Contraseña',
    tabPin: 'PIN de turno',
    showSecret: 'Mostrar',
    hideSecret: 'Ocultar',
    submit: 'Ingresar',
    submitting: 'Ingresando…',
    demoUsers: 'Ingresar como',
  },
  account: {
    title: 'Cambiar contraseña',
    current: 'Contraseña actual',
    password: 'Contraseña nueva (mínimo 8 caracteres)',
    save: 'Guardar',
    done: 'Listo, guardamos la contraseña nueva.'
  },
  planilla: {
    button: 'Cargar planilla',
    intro:
      'Subí un archivo CSV (por ahora solo CSV). Cargá primero las compras, que crean los insumos con su costo, y después las recetas.',
    type: 'Qué vas a cargar',
    types: { purchases: 'Compras', recipes: 'Recetas (carta)', sales: 'Ventas' },
    columns: {
      purchases:
        'Columnas: fecha, insumo, cantidad, unidad y costo unitario (o total). Opcionales: proveedor, sucursal.',
      recipes:
        'Columnas: plato, insumo, cantidad y unidad. Opcionales: precio de venta, código. Los insumos tienen que existir.',
      sales:
        'Columnas: fecha, plato, cantidad y precio unitario (o total). Opcionales: sucursal, turno, código.'
    },
    template: 'Descargar modelo',
    branch: 'Sucursal para las filas que no la indican',
    pick: 'Elegir archivo CSV',
    reading: 'Revisando el archivo…',
    tooBig: 'El archivo es demasiado grande (máximo 4 MB). Dividilo en partes.',
    summary: '{valid} de {total} filas listas para importar',
    already: 'Este archivo ya se importó antes.',
    missingColumns: 'Faltan columnas en el archivo: {cols}. Revisá los títulos de la primera fila.',
    foundColumns: 'Columnas que encontramos:',
    newIngredients: 'Se van a crear {n} insumos nuevos.',
    unmatchedSales:
      '{n} ventas no coinciden con ningún plato de la carta (se guardan igual, sin costo asociado).',
    errorsTitle: 'Filas con errores',
    errorsMore: 'Se muestran los primeros {n} errores.',
    sampleTitle: 'Así se van a cargar (primeras filas)',
    col: {
      row: 'Fila',
      field: 'Campo',
      message: 'Problema',
      date: 'Fecha',
      ingredient: 'Insumo',
      quantity: 'Cantidad',
      unitCost: 'Costo por unidad',
      total: 'Total',
      dish: 'Plato',
      price: 'Precio de venta'
    },
    fields: {
      date: 'Fecha',
      branch: 'Sucursal',
      ingredient: 'Insumo',
      quantity: 'Cantidad',
      unit: 'Unidad',
      unitCost: 'Costo',
      item: 'Plato',
      unitPrice: 'Precio',
      recipe: 'Plato'
    },
    confirm: 'Importar',
    confirmSkip: 'Importar sin las filas con errores',
    importing: 'Importando…',
    done: 'Listo: se importaron {n} filas.',
    skippedRows: 'Se omitieron {n} filas con errores.',
    doneIngredients: 'Insumos nuevos: {n}.',
    doneChanges: 'Costos actualizados: {n}.',
    doneRecipes: 'Platos cargados o actualizados: {n}.',
    again: 'Cargar otra planilla',
    close: 'Cerrar'
  },  
  margin: {
    search: 'Buscar plato',
    allStatuses: 'Todos los estados',
    incompleteOption: 'Falta completar',
    belowTargetFilter: 'Margen < {n} %',
    empty: 'Todavía no hay platos. Usá "Cargar planilla" para subir tus compras y tus recetas.',
    kpi: {
      avgMargin: 'Margen sobre insumos',
      avgMarginHint: 'Meta: {n} %',
      belowTarget: 'Platos bajo la meta',
      belowTargetHint: 'Margen < {n} %',
      incomplete: 'Platos sin costo completo',
      incompleteHint: 'Falta un costo o el precio de venta',
      priceIncreases: 'Insumos que subieron',
      priceIncreasesHint: 'Últimos {n} días'
    },
    col: {
      dish: 'Plato',
      price: 'Precio',
      cost: 'Costo',
      margin: 'Margen',
      status: 'Estado',
      ingredient: 'Insumo',
      quantity: 'Cantidad neta',
      yield: 'Rendimiento',
      unitCost: 'Costo por unidad',
      share: 'Peso en el costo',
      before: 'Antes',
      after: 'Después',
      change: 'Cambio'
    },
    issue: {
      missingCost: 'Falta el costo',
      noPrice: 'Sin precio de venta'
    },
    detail: {
      costHistory: 'Cómo cambió el costo del plato',
      ingredientHistory: 'Precio de {name}',
      noHistory: 'Todavía no hay suficientes cambios de precio para mostrar.',
      missingCostHint:
        'Hay insumos sin costo cargado (en rojo): el margen no se calcula hasta completarlos.',
      close: 'Cerrar',
      backToDish: '← Ver costo del plato',      
    },
    sim: {
      title: 'Simulador de suba de insumos',
      intro: 'Probá cómo quedan tus márgenes si cambia el precio de uno o más insumos.',
      ingredient: 'Insumo',
      choose: 'Elegí un insumo',
      percent: 'Variación (%)',
      add: 'Agregar insumo',
      remove: 'Quitar',
      run: 'Simular',
      running: 'Simulando…',
      affected: 'Platos afectados',
      newBelow: 'Pasan a estar bajo la meta',
      avgDelta: 'Cambio promedio del margen',
      skipped: 'Sin comparar por falta de datos: {n}',
      noResult: 'Ningún plato usa esos insumos.',
      stepChanges: 'Qué insumos suben',
      stepImpact: 'Cómo quedan tus platos',
      costFrom: 'Costo por unidad: {from} → {to}',
      crossed: 'Pasa bajo la meta',
      target: 'Meta {n} %',
      legendBefore: 'Antes',
      legendAfter: 'Después',
      verdictBad: 'Con estos cambios, {n} plato(s) quedarían bajo la meta de margen.',
      verdictOk: 'Ningún plato queda bajo la meta con estos cambios.',
      idle: 'Elegí un insumo, ajustá la suba y tocá Simular para ver el impacto en cada plato.',      
    },
    history: {
      title: 'Historial de insumos',
      intro: 'Cómo cambió el costo de cada insumo. Cada cambio queda guardado y no se puede borrar.',
      search: 'Buscar insumo',
      empty: 'Todavía no hay insumos. Cargá primero las compras.',
      noMatch: 'Ningún insumo coincide con la búsqueda.',
      view: 'Ver historial',
      yield: 'Rendimiento (%)',
      yieldSave: 'Guardar rendimiento',
      yieldSaved: 'Listo, guardamos el rendimiento.',
      current: 'Costo actual',
      first: 'Primer registro',
      total: 'Variación acumulada',
      col: { name: 'Insumo', date: 'Fecha', cost: 'Costo por unidad', updated: 'Última actualización', change: 'Variación', source: 'Origen' },
      source: { import: 'Planilla', manual: 'Carga manual' }
    },  
    alerts: {
      title: 'Alertas',
      none: 'Sin alertas por ahora.',
      priceIncreases: 'Insumos que subieron',
      belowTarget: 'Platos bajo la meta',
      dishesUsing: 'lo usan {n} platos'
    }
  },  
  flow: {
    title: 'Stock y mermas',
    countButton: 'Cargar conteo',
    wasteButton: 'Registrar merma',
    noBranch: 'Elegí una sucursal para ver el stock.',
    kpi: {
      shortage: 'Faltante valorizado',
      noCount: 'Todavía no hay conteos',
      outOfTolerance: 'Insumos con diferencia',
      outOfToleranceHint: 'Más de {n} % de desvío',
      waste: 'Mermas de los últimos {n} días',
      wasteHint: 'Vencidos, roturas y consumo interno',
      desposteHint: 'Ya están en el costo del plato'
    },
    audit: {
      noCount:
        'Todavía no hay conteos. Cargá el primero con "Cargar conteo": es la base para calcular lo que debería haber.',
      countOf: 'Conteo del {date}',
      pick: 'Ver otro conteo',
      tolerance: 'Se marca como diferencia a partir de {n} %.',
      unmatchedSales: '{n} ventas no coinciden con ningún plato y no descontaron stock.',
      noBaseHint: 'Los insumos sin conteo anterior se comparan desde el próximo conteo.',
      col: {
        ingredient: 'Insumo',
        base: 'Conteo anterior',
        purchased: 'Compras',
        consumed: 'Consumo por ventas',
        wasted: 'Mermas',
        expected: 'Debería haber',
        counted: 'Hay',
        variance: 'Diferencia',
        cost: 'En pesos',
        status: 'Estado'
      },
      status: {
        ok: 'En orden',
        shortage: 'Faltante',
        surplus: 'Sobrante',
        noBase: 'Sin conteo anterior'
      },
      filter: 'Filtrar por estado',
      filters: { all: 'Todos', shortage: 'Faltantes', surplus: 'Sobrantes', ok: 'En orden' },      
    },
    stock: {
      title: 'Stock de hoy (teórico)',
      empty: 'Cuando cargues un conteo, acá vas a ver cuánto debería haber hoy.',
      since: 'Desde el conteo',
      expected: 'Debería haber',
      value: 'Valor',
      negative: 'Hay insumos en negativo: se vendió más de lo que había. Revisá compras o recetas.'
    },
    count: {
      title: 'Cargar conteo',
      intro:
        'Contá lo que hay y escribilo en kg, l o unidades. Los insumos que dejes vacíos no entran en el conteo.',
      warehouse: 'Depósito',
      search: 'Buscar insumo',
      note: 'Nota (opcional)',
      filled: '{n} insumos con cantidad',
      empty: 'Todavía no hay insumos. Importá primero las compras.',
      save: 'Guardar conteo',
      saving: 'Guardando…',
      close: 'Cerrar',
      col: { ingredient: 'Insumo', count: 'Hay' }
    },
    waste: {
      title: 'Registrar merma o recorte',
      ingredient: 'Insumo',
      choose: 'Elegí un insumo',
      quantity: 'Cantidad ({unit})',
      type: 'Motivo',
      shift: 'Turno',
      warehouse: 'Depósito',
      note: 'Nota (opcional)',
      save: 'Guardar',
      saving: 'Guardando…',
      cancel: 'Cancelar',
      empty: 'Sin mermas en este período.',
      desposteNote: 'Los recortes de carne ya están en el costo del plato: no descuentan stock.',
      col: { date: 'Fecha', ingredient: 'Insumo', type: 'Motivo', quantity: 'Cantidad', cost: 'En pesos' },
      types: {
        vencimiento: 'Vencido',
        preparacion: 'Desperdicio al preparar',
        rotura: 'Rotura',
        consumo: 'Consumo interno',
        desposte: 'Recortes de carne',
        otro: 'Otro'
      }
    },
    alerts: {
      title: 'Alertas',
      none: 'Sin alertas por ahora.',
      heavyDays: 'Días con mucha merma',
      heavyDay: '{day}: {kg} kg (límite {limit} kg)',
      top: 'Lo que más se pierde'
    }
  },
  loyal: {
    title: 'Clientes y sellos',
    yes: 'Sí',
    no: 'No',
    // Si cambiás este texto, subí CONSENT_VERSION en server/services/loyal.service.js
    consentText:
      'Acepto recibir novedades y promociones de {name} por WhatsApp o correo. Puedo darme de baja cuando quiera desde mi tarjeta.',
    privacy:
      '{name} guarda tus datos para tu tarjeta de sellos y, si lo aceptaste, para enviarte novedades. Podés corregirlos o pedir que los eliminen cuando quieras: se atiende en hasta 5 días hábiles. Podés consultar tus datos gratis cada seis meses (art. 14, inc. 3, Ley 25.326). La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, atiende las denuncias y reclamos por incumplimientos en la protección de datos personales.',
    tabs: {
      counter: 'Mostrador',
      inactive: 'Clientes que no vuelven',
      campaigns: 'Novedades',
      requests: 'Pedidos de datos'
    },
    kpi: {
      customers: 'Clientes con tarjeta',
      customersHint: '{n} aceptan novedades',
      inactive: 'Hace tiempo que no vienen',
      inactiveHint: 'Más de {n} días sin venir',
      reactivated: 'Volvieron este mes',
      reactivatedHint: 'Meta: {n} por mes',
      stamps: 'Sellos del mes',
      stampsHint: 'Premios canjeados: {n}'
    },
    overdue: 'Hay {n} pedidos de eliminación de datos fuera de plazo. Atendelos hoy.',
    counter: {
      title: 'Mostrador',
      intro: 'Escaneá el QR del cliente, escribí su código o buscalo por nombre o teléfono.',
      search: 'Nombre, teléfono o código',
      scan: 'Escanear QR',
      closeScan: 'Cerrar cámara',
      cameraError: 'No pudimos abrir la cámara. Escribí el código que figura debajo del QR.',
      noScan: 'Este navegador no puede escanear: escribí el código que figura debajo del QR.',
      stampCode: 'Sellar con este código',
      list: 'Clientes',
      empty: 'Todavía no hay clientes. Registrá el primero acá abajo.',
      stamp: 'Sellar',
      redeem: 'Canjear premio',
      rewards: 'Premios: {n}',
      newsYes: 'Acepta novedades',
      newsNo: 'No recibe novedades',
      link: 'Link de la tarjeta',
      linkHint: 'Que el cliente lo escanee con la cámara de su celular para guardar su tarjeta.',
      copy: 'Copiar link',
      copied: 'Copiado',
      edit: 'Corregir datos',
      erase: 'Eliminar datos',
      eraseConfirm: '¿Eliminar todos los datos de {name}? No se puede deshacer.',
      save: 'Guardar',
      saving: 'Guardando…',
      cancel: 'Cancelar',
      result: {
        created: 'Cliente registrado.',
        stamp: 'Sello cargado.',
        redeem: 'Premio canjeado.',
        edited: 'Datos corregidos.',
        reward: '¡Completó la tarjeta! Tiene un premio para canjear.',
        reactivated: 'Hacía tiempo que no venía: cuenta como cliente que volvió.'
      }
    },
    register: {
      title: 'Cliente nuevo',
      name: 'Nombre',
      phone: 'Teléfono',
      phoneHint: 'Con característica, sin 0 ni 15. Ejemplo: 11 2345-6789',
      email: 'Correo (opcional)',
      consentNeedsContact: 'Para recibir novedades hace falta un teléfono o un correo.',
      submit: 'Registrar',
      submitting: 'Registrando…'
    },
    inactive: {
      title: 'Clientes que hace tiempo no vienen',
      intro: 'Hace más de {n} días que no tienen sellos ni canjes.',
      withConsent: '{n} aceptaron recibir novedades.',
      empty: 'Nadie está inactivo por ahora.',
      createCampaign: 'Armar una campaña para ellos',
      col: {
        name: 'Cliente',
        last: 'Última visita',
        days: 'Días',
        rewards: 'Premios',
        news: 'Novedades',
        phone: 'Teléfono'
      }
    },
    campaigns: {
      title: 'Novedades por WhatsApp o correo',
      intro:
        'Solo se incluye a los clientes que aceptaron recibir novedades. Cada mensaje lleva un link para darse de baja.',
      name: 'Nombre de la campaña',
      channel: 'Canal',
      channels: { whatsapp: 'WhatsApp', email: 'Correo' },
      audience: 'A quién',
      audiences: {
        inactive: 'Los que hace tiempo no vienen',
        rewardPending: 'Los que tienen un premio sin canjear',
        all: 'Todos los que aceptaron novedades'
      },
      message: 'Mensaje',
      messageHint: 'Podés escribir {nombre} para poner el nombre del cliente.',
      create: 'Crear campaña',
      creating: 'Creando…',
      empty: 'Todavía no hay campañas.',
      open: 'Ver',
      close: 'Cerrar',
      summary: '{sent} de {total} enviados',
      send: 'Enviar',
      sendAgain: 'Enviar de nuevo',
      sentLabel: 'Enviado',
      excluded: 'Ya no acepta novedades',
      subject: 'Novedades de {name}',
      unsubscribe: 'Si no querés recibir más mensajes, date de baja acá: {url}',
      col: {
        name: 'Campaña',
        audience: 'A quién',
        channel: 'Canal',
        date: 'Fecha',
        sent: 'Enviados',
        customer: 'Cliente',
        contact: 'Contacto',
        action: ''
      }
    },
    requests: {
      title: 'Pedidos de eliminación de datos',
      intro: 'Se atienden en hasta 5 días hábiles desde que llegan.',
      open: 'Pendientes',
      all: 'Todos',
      empty: 'No hay pedidos.',
      deleted: 'Cliente eliminado',
      overdue: 'Vencido',
      erase: 'Eliminar datos',
      eraseConfirm: '¿Eliminar todos los datos de {name}? No se puede deshacer.',
      reject: 'Rechazar',
      reason: 'Motivo del rechazo',
      confirmReject: 'Confirmar rechazo',
      cancel: 'Cancelar',
      status: { open: 'Pendiente', done: 'Hecho', rejected: 'Rechazado' },
      col: { customer: 'Cliente', received: 'Llegó', due: 'Plazo', status: 'Estado', action: '' }
    },
    card: {
      title: 'Tu tarjeta de sellos',
      progress: '{n} de {total} sellos',
      rewards: 'Premios para canjear: {n}. Pedilo en caja.',
      showQr: 'Mostrá este código en caja para sumar sellos.',
      missing: 'No encontramos esta tarjeta. Pedí un link nuevo en el local.',
      news: 'Novedades y promociones',
      newsOn: 'Estás recibiendo novedades. Podés darte de baja cuando quieras.',
      newsOff: 'No estás recibiendo novedades.',
      subscribe: 'Quiero recibir novedades',
      unsubscribe: 'Darme de baja',
      needContact: 'Para recibir novedades cargá un teléfono o un correo en "Mis datos".',
      data: 'Mis datos',
      save: 'Guardar',
      saved: 'Listo, guardamos los cambios.',
      erase: 'Pedir que borren mis datos',
      eraseHint: 'Lo atendemos en hasta 5 días hábiles. Vas a perder tus sellos y premios.',
      eraseConfirm: '¿Querés que borremos todos tus datos, tus sellos y tus premios?',
      erasePending: 'Recibimos tu pedido el {date}. Lo atendemos antes del {due}.'
    }
  }, 
  dashboard: {
    title: 'Resumen general',
    noAccess: 'Tu usuario no tiene un resumen para mostrar. Elegí un módulo en el menú.',
    unavailable: 'No pudimos cargar el resumen de {name}. Probá de nuevo más tarde.',
    margin: {
      foodCost: 'Costo de insumos',
      foodCostSub: 'Cuánto se va en insumos',
      foodCostNone: 'Faltan costos o precios',
      foodCostVs: '{delta} vs. {base}',
      avgMargin: 'Margen promedio',
      avgMarginSub: 'Sobre insumos',
      avgMarginHint: 'Objetivo: más de {n} %',
      atRisk: 'Platos en riesgo o críticos',
      atRiskSub: 'Requieren acción',
      atRiskHint: 'Revisar costos',
      atRiskOk: 'Todo en objetivo',
      worst: 'Plato más comprometido',
      seeAll: 'Ver todos los platos',
      simulator:
        'Simulador GastroMargin: una suba del +{pct} % en {name} afecta a {n} plato(s). Lo que se va en insumos pasaría de {from} a {to}.',
      simulatorLink: 'Probar el simulador'
    },
    flow: {
      alerts: 'Días con mucha merma',
      alertsHint: 'Más de {n} kg en el día',
      surplus: 'Sobrante: {n}',
      cardTitle: 'GastroFlow: control de stock',
      cardSub: 'Debería haber / Hay',
      noCount: 'Todavía no hay conteos. Cargá el primero en Stock y mermas.',
      noShortages: 'Sin faltantes en el último conteo.',
      missing: 'Faltan {qty}',
      go: 'Ir a Stock y mermas'
    },
    loyal: {
      cardTitle: 'GastroLoyal: clientes inactivos',
      cardSub: 'Más de {n} días sin venir',
      recovered: '{n} clientes volvieron este mes',
      goal: 'Meta: {n} por mes',
      go: 'Ir a Clientes y sellos'
    }
  },
  settings: {
    nav: 'Ajustes del Sistema',
    title: 'Ajustes del sistema',
    saved: 'Listo, guardamos los cambios.',
    modules: {
      title: 'Módulos contratados',
      desc: {
        margin: 'Rentabilidad por plato',
        flow: 'Stock, desvíos y mermas',
        loyal: 'Clientes y sellos'
      },
      locked: 'Los módulos los activa Linkincode según tu suscripción. Para sumar o quitar uno, escribinos.',
      combos: 'Cualquier combinación funciona (7 de 7):',
      keepData: 'Apagar un módulo no borra sus datos.'
    },
    rules: {
      title: 'Reglas',
      save: 'Guardar cambios',
      saving: 'Guardando…',
      targetMargin: 'Margen objetivo (%)',
      wasteAlertKg: 'Alerta de merma (kg)',
      inactiveDays: 'Días para considerar inactivo',
      stampsPerReward: 'Sellos por premio'
    }
  },       
  modules: {
    margin: 'GastroMargin',
    flow: 'GastroFlow',
    loyal: 'GastroLoyal',
    soon: 'Esta sección se habilita en una próxima etapa.'
  }  
}
