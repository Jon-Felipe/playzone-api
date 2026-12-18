import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module.js';
import { GamesModule } from './modules/games/games.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { PublishersModule } from './modules/publishers/publishers.module.js';
import { CatalogReferenceModule } from './modules/catalog-reference/catalog-reference.module.js';
import { CartModule } from './modules/cart/cart.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    DatabaseModule,
    AuthModule,
    GamesModule,
    UsersModule,
    PublishersModule,
    CatalogReferenceModule,
    CartModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
