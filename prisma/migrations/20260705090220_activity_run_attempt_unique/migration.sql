-- CreateIndex
CREATE UNIQUE INDEX "ActivityRun_userId_moduleId_activityId_attempt_key" ON "ActivityRun"("userId", "moduleId", "activityId", "attempt");
