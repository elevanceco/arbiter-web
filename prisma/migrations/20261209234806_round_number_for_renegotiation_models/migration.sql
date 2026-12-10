/*
  Warnings:

  - A unique constraint covering the columns `[eventSupplierId,roundNumber]` on the table `RenegotiationSupplierRequest` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `roundNumber` to the `Renegotiation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `roundNumber` to the `RenegotiationSupplierRequest` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Renegotiation" ADD COLUMN     "roundNumber" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "RenegotiationSupplierRequest" ADD COLUMN     "roundNumber" INTEGER NOT NULL;

-- CreateIndex
CREATE INDEX "Renegotiation_eventId_roundNumber_idx" ON "Renegotiation"("eventId", "roundNumber");

-- CreateIndex
CREATE UNIQUE INDEX "RenegotiationSupplierRequest_eventSupplierId_roundNumber_key" ON "RenegotiationSupplierRequest"("eventSupplierId", "roundNumber");
