-- CreateEnum
CREATE TYPE "ProjectKind" AS ENUM ('PERSONAL', 'FREELANCE');

-- CreateEnum
CREATE TYPE "JournalCategory" AS ENUM ('BUILD', 'LEARNING', 'READING', 'WRITING', 'CONTENT');

-- CreateEnum
CREATE TYPE "PlanArea" AS ENUM ('PERSONAL', 'FREELANCE', 'LEARNING', 'CONTENT', 'READING', 'WRITING');

-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('TODO', 'DONE');

-- CreateEnum
CREATE TYPE "LearningStatus" AS ENUM ('PLANNED', 'LEARNING', 'PRACTICING', 'COMPLETED');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "clientName" TEXT,
ADD COLUMN     "kind" "ProjectKind" NOT NULL DEFAULT 'PERSONAL';

-- AlterTable
ALTER TABLE "WorkSession" ADD COLUMN     "category" "JournalCategory" NOT NULL DEFAULT 'BUILD';

-- CreateTable
CREATE TABLE "DailyPlanItem" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "area" "PlanArea" NOT NULL,
    "date" TEXT NOT NULL,
    "status" "PlanStatus" NOT NULL DEFAULT 'TODO',
    "completedAt" TIMESTAMP(3),
    "projectId" TEXT,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyPlanItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningItem" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "resourceUrl" TEXT,
    "nextAction" TEXT,
    "status" "LearningStatus" NOT NULL DEFAULT 'PLANNED',
    "completedAt" TIMESTAMP(3),
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LearningItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DailyPlanItem_userId_date_idx" ON "DailyPlanItem"("userId", "date");

-- CreateIndex
CREATE INDEX "DailyPlanItem_userId_status_idx" ON "DailyPlanItem"("userId", "status");

-- CreateIndex
CREATE INDEX "LearningItem_userId_status_idx" ON "LearningItem"("userId", "status");

-- AddForeignKey
ALTER TABLE "DailyPlanItem" ADD CONSTRAINT "DailyPlanItem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyPlanItem" ADD CONSTRAINT "DailyPlanItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningItem" ADD CONSTRAINT "LearningItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
