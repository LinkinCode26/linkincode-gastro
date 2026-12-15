// Tests de aislamiento multi-tenant (ADR 0001). Requieren MongoDB (ver helpers/db.js).
import '../core/registerPlugins.js'
import mongoose from 'mongoose'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { bypassTenantScope, runWithTenant, TenantContextError } from '../core/tenantContext.js'
import { markTenantExempt, scopePipeline } from '../core/tenantPlugin.js'
import { skipWithoutDb } from './helpers/db.js'

const skip = await skipWithoutDb()

const Item = mongoose.model(
  'IsoItem',
  new mongoose.Schema({ name: String, qty: Number }, { timestamps: false })
)
const Exempt = mongoose.model(
  'IsoExempt',
  markTenantExempt(new mongoose.Schema({ name: { type: String, unique: true } }))
)

const A = (fn) => runWithTenant('tenant-a', fn)
const B = (fn) => runWithTenant('tenant-b', fn)

describe.skipIf(skip)('aislamiento entre tenants', () => {
  beforeAll(async () => {
    await bypassTenantScope(() => Item.deleteMany({}))
    await A(() => Item.create({ name: 'a1', qty: 1 }))
    await A(() =>
      Item.insertMany([
        { name: 'a2', qty: 2 },
        { name: 'a3', qty: 3 }
      ])
    )
    await B(() => Item.create({ name: 'b1', qty: 10 }))
  })
  afterAll(async () => {
    await bypassTenantScope(() => Item.deleteMany({}))
    await mongoose.disconnect()
  })

  it('sin tenant en el contexto falla cerrado', async () => {
    await expect(Item.find()).rejects.toBeInstanceOf(TenantContextError)
    await expect(Item.create({ name: 'x' })).rejects.toBeInstanceOf(TenantContextError)
    await expect(Item.insertMany([{ name: 'x' }])).rejects.toBeInstanceOf(TenantContextError)
    await expect(Item.aggregate([{ $match: {} }])).rejects.toBeInstanceOf(TenantContextError)
    await expect(Item.countDocuments()).rejects.toBeInstanceOf(TenantContextError)
  })

  it('find, count, distinct y aggregate solo ven su tenant', async () => {
    expect((await A(() => Item.find())).map((d) => d.name).sort()).toEqual(['a1', 'a2', 'a3'])
    expect(await B(() => Item.countDocuments())).toBe(1)
    expect(await A(() => Item.distinct('name')).then((r) => r.length)).toBe(3)
    const agg = await B(() => Item.aggregate([{ $group: { _id: null, total: { $sum: '$qty' } } }]))
    expect(agg[0].total).toBe(10)
  })

  it('no se puede leer por _id un documento de otro tenant', async () => {
    const b1 = await bypassTenantScope(() => Item.findOne({ name: 'b1' }))
    expect(await A(() => Item.findById(b1._id))).toBeNull()
    expect(await B(() => Item.findById(b1._id))).not.toBeNull()
  })

  it('un filtro explícito a otro tenant se rechaza', async () => {
    await expect(A(() => Item.find({ tenantId: 'tenant-b' }))).rejects.toBeInstanceOf(
      TenantContextError
    )
  })

  it('update y delete no tocan a otros tenants', async () => {
    await A(() => Item.updateMany({}, { $set: { qty: 99 } }))
    expect((await B(() => Item.findOne({ name: 'b1' }))).qty).toBe(10)
    await expect(
      A(() => Item.updateOne({ name: 'a1' }, { $set: { tenantId: 'tenant-b' } }))
    ).rejects.toBeInstanceOf(TenantContextError)
    await A(() => Item.deleteMany({ name: 'b1' }))
    expect(await B(() => Item.countDocuments())).toBe(1)
  })

  it('bulkWrite se acota al tenant', async () => {
    await A(() =>
      Item.bulkWrite([
        { insertOne: { document: { name: 'a4', qty: 4 } } },
        { updateMany: { filter: {}, update: { $set: { qty: 7 } } } },
        { deleteOne: { filter: { name: 'b1' } } }
      ])
    )
    expect(await B(() => Item.countDocuments())).toBe(1)
    expect((await B(() => Item.findOne())).qty).toBe(10)
    expect(await A(() => Item.countDocuments({ name: 'a4' }))).toBe(1)
  })

  it('save/insertMany con otro tenantId se rechazan', async () => {
    await expect(A(() => Item.create({ name: 'x', tenantId: 'tenant-b' }))).rejects.toBeInstanceOf(
      TenantContextError
    )
    await expect(
      A(() => Item.insertMany([{ name: 'x', tenantId: 'tenant-b' }]))
    ).rejects.toBeInstanceOf(TenantContextError)
  })

  it('aggregate rechaza $lookup y similares', () => {
    expect(() => scopePipeline([{ $lookup: {} }], 'a')).toThrow(TenantContextError)
  })

  it('bypassTenantScope es explícito y ve todo', async () => {
    expect(await bypassTenantScope(() => Item.countDocuments())).toBeGreaterThan(1)
  })

  it('los modelos exentos no exigen tenant', async () => {
    await Exempt.deleteMany({})
    await Exempt.create({ name: 'x' })
    expect(await Exempt.countDocuments()).toBe(1)
    expect(Exempt.schema.path('tenantId')).toBeUndefined()
  })
})
