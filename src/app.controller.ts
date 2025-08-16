import { Controller, Get, Post } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('test')
  getTest(): string {
    return 'This is a test endpoint - no middleware, no auth required!';
  }

  @Get('health')
  getHealth(): object {
    return {
      status: 'OK',
      timestamp: new Date().toISOString(),
      message: 'Service is running without middleware'
    };
  }

  @Post('simple-test')
  simpleTest(): object {
    return {
      message: 'Simple POST test - no auth required!',
      timestamp: new Date().toISOString(),
      success: true
    };
  }
}
