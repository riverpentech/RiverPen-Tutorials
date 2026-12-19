import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { EngagementModule } from '../engagement/engagement.module.js';
import { CourseEditorController } from './course-editor.controller.js';
import { CourseEditorService } from './course-editor.service.js';
import { LearningController } from './learning.controller.js';
import { LearningService } from './learning.service.js';

@Module({
  imports: [AuthModule, EngagementModule],
  controllers: [LearningController, CourseEditorController],
  providers: [LearningService, CourseEditorService],
  exports: [LearningService, CourseEditorService],
})
export class LearningModule {}
