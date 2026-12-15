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
    noModules: 'Todavía no hay módulos activos para tu usuario.'
  },
  auth: {
    title: 'Ingresá a tu cuenta',
    email: 'Correo',
    password: 'Contraseña',
    pin: 'PIN de turno',
    usePin: 'Entrar con PIN de turno',
    usePassword: 'Entrar con contraseña',
    submit: 'Ingresar',
    submitting: 'Ingresando…'
  },
  modules: {
    margin: 'GastroMargin',
    flow: 'GastroFlow',
    loyal: 'GastroLoyal',
    soon: 'Esta sección se habilita en una próxima etapa.'
  }  
}
