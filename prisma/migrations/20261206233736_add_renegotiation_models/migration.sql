-- CreateEnum
CREATE TYPE "RenegotiationStatus" AS ENUM ('SENT', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RenegotiationEmailStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "Renegotiation" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "status" "RenegotiationStatus" NOT NULL DEFAULT 'SENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Renegotiation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RenegotiationSupplierRequest" (
    "id" TEXT NOT NULL,
    "renegotiationId" TEXT NOT NULL,
    "eventSupplierId" TEXT NOT NULL,
    "deadline" TIMESTAMP(3) NOT NULL,
    "instructions" TEXT,
    "emailStatus" "RenegotiationEmailStatus" NOT NULL DEFAULT 'PENDING',
    "emailSentAt" TIMESTAMP(3),
    "emailLastAttemptAt" TIMESTAMP(3),
    "emailFailureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RenegotiationSupplierRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RenegotiationSupplierRequestItem" (
    "id" TEXT NOT NULL,
    "supplierRequestId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "requestedQuantity" DECIMAL(18,4),
    "targetUnitPrice" DECIMAL(18,4),
    "originalQuotedQuantity" DECIMAL(18,4) NOT NULL,
    "originalUnitPrice" DECIMAL(18,4) NOT NULL,
    "currency" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RenegotiationSupplierRequestItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Renegotiation_eventId_idx" ON "Renegotiation"("eventId");

-- CreateIndex
CREATE INDEX "Renegotiation_createdById_idx" ON "Renegotiation"("createdById");

-- CreateIndex
CREATE INDEX "Renegotiation_createdAt_idx" ON "Renegotiation"("createdAt");

-- CreateIndex
CREATE INDEX "RenegotiationSupplierRequest_eventSupplierId_idx" ON "RenegotiationSupplierRequest"("eventSupplierId");

-- CreateIndex
CREATE INDEX "RenegotiationSupplierRequest_emailStatus_idx" ON "RenegotiationSupplierRequest"("emailStatus");

-- CreateIndex
CREATE UNIQUE INDEX "RenegotiationSupplierRequest_renegotiationId_eventSupplierI_key" ON "RenegotiationSupplierRequest"("renegotiationId", "eventSupplierId");

-- CreateIndex
CREATE INDEX "RenegotiationSupplierRequestItem_itemId_idx" ON "RenegotiationSupplierRequestItem"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "RenegotiationSupplierRequestItem_supplierRequestId_itemId_key" ON "RenegotiationSupplierRequestItem"("supplierRequestId", "itemId");

-- AddForeignKey
ALTER TABLE "Renegotiation" ADD CONSTRAINT "Renegotiation_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "SourcingEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Renegotiation" ADD CONSTRAINT "Renegotiation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RenegotiationSupplierRequest" ADD CONSTRAINT "RenegotiationSupplierRequest_renegotiationId_fkey" FOREIGN KEY ("renegotiationId") REFERENCES "Renegotiation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RenegotiationSupplierRequest" ADD CONSTRAINT "RenegotiationSupplierRequest_eventSupplierId_fkey" FOREIGN KEY ("eventSupplierId") REFERENCES "EventSupplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RenegotiationSupplierRequestItem" ADD CONSTRAINT "RenegotiationSupplierRequestItem_supplierRequestId_fkey" FOREIGN KEY ("supplierRequestId") REFERENCES "RenegotiationSupplierRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RenegotiationSupplierRequestItem" ADD CONSTRAINT "RenegotiationSupplierRequestItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "SourcingItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
