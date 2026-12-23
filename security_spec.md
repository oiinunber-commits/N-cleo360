# Núcleo360 — Firestore Security Spec (Phase 0)

## Data Invariants
1. All access requires `request.auth != null && request.auth.token.email_verified == true`.
2. Private collections live under `/users/{ownerId}/...` scoped strictly to `request.auth.uid == ownerId`.
3. Shared farms live under `/farms/{farmId}` with explicit role membership in `/farms/{farmId}/members/{uid}` (`dono`, `agronomo`, `operador`).
4. Joining a shared farm requires presenting a valid `inviteCode` matching `/farmInvites/{inviteCode}` (`allow list: if false` so codes cannot be enumerated) and only grants the invite's `defaultRole` (`agronomo` or `operador`, never `dono`).
5. Farm RBAC:
   - `dono`: manage farm metadata, invites, members, delete records/fields/zones/orders/stock, reopen completed orders.
   - `agronomo`: read everything, create/update fields, zones, work orders, and stock items, create applications.
   - `operador`: read everything, create applications, advance non-completed work order status (`pendente`/`em_andamento` → `concluida`), and deduct stock quantity (`quantity <= existing().quantity`).
6. `applications` records are immutable (`allow update: if false`) in both personal and farm collections.
7. Optional calibration and cost fields (`nozzle`, `dropletClass`, `pressureBar`, `speedKmh`, `costPerHa`, `totalCost`) enforce strict types, enums, and bounds.
8. `ownerId`, `userId`, `farmId`, and `createdAt`/`joinedAt` are immutable across updates; timestamps match `request.time`.

## Dirty Dozen Test Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1/fields/f1`, `/farms/farm1/workOrders/o1`, or `/farms/farm1/stockItems/s1`.
2. Non-member reading `/farms/farm1/workOrders/o1` or `/farms/farm1/stockItems/s1`.
3. Enumerating `/farmInvites` via `list`.
4. Privilege escalation: joining `/farms/farm1/members/u2` with `role: "dono"` using an operator invite code.
5. Operator creating or deleting a `workOrders` or `stockItems` doc in a shared farm.
6. Operator increasing `stockItems.quantity` (arbitrary restock) or editing `pricePerUnit`/`minAlert`.
7. Operator reverting or editing a `workOrders` doc whose status is already `concluida`.
8. Updating an existing `applications` audit record in `/users/u1/applications/a1` or `/farms/farm1/applications/a1`.
9. Injecting unknown fields (`"isAdmin": true`) on `farms`, `members`, `fields`, `sensitiveZones`, `applications`, `workOrders`, or `stockItems`.
10. Invalid `dropletClass: "neblina"`, `status: "cancelada"` on `workOrders`, or negative `costPerHa`/`pricePerUnit`/`quantity`.
11. Client timestamp spoofing on `createdAt`/`updatedAt`/`joinedAt`.
12. `ownerId` spoofing on `/farms/farm1/workOrders/o1` or `/farms/farm1/stockItems/s1` creation.
