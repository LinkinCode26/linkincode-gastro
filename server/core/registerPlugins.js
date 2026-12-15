// Primer import del servidor, de los scripts y de los tests: el plugin tiene que estar
// registrado antes de que se compile cualquier modelo (ADR 0001).
import mongoose from 'mongoose'
import { tenantPlugin } from './tenantPlugin.js'

// El plugin agrega `tenantId` obligatorio: no debe aplicarse a subdocumentos.
mongoose.set('applyPluginsToChildSchemas', false)
mongoose.plugin(tenantPlugin)
