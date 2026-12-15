// Endpoints /api/import: POST /:type/preview y /:type/confirm (purchases | sales | recipes).
// El cliente lee el archivo y manda el texto en JSON (sin dependencias de upload).
import { Router } from 'express'
import { z } from 'zod'
import { IMPORT_TYPES } from '../importers/genericCsv.js'
import { confirmImport, ImportError, previewImport } from '../services/import.service.js'
import { requirePermission } from '../middlewares/rbac.js'

const router = Router()

const bodySchema = z.object({
  fileName: z.string().max(200).optional(),
  content: z.string().min(1),
  branchId: z.string().optional(),
  skipInvalid: z.boolean().optional()
})

router.use(requirePermission('import:write'))

const handle = (step) => async (req, res) => {
  const { type } = req.params
  if (!IMPORT_TYPES.includes(type))
    return res.status(404).json({ code: 'BAD_TYPE', message: 'Tipo de importación desconocido' })
  const input = bodySchema.parse(req.body)
  const { config } = req.tenant
  try {
    res.json(
      step === 'preview'
        ? await previewImport(type, input, config)
        : await confirmImport(type, input, config, req.auth.userId)
    )
  } catch (err) {
    if (err instanceof ImportError)
      return res.status(err.status).json({ code: err.code, message: err.message })
    throw err
  }
}

router.post('/:type/preview', handle('preview'))
router.post('/:type/confirm', handle('confirm'))

export default router
