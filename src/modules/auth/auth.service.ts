import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { UserStatus } from '../../generated/prisma/enums.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    try {
      const user = await this.prisma.user.create({
        data: {
          firstName: dto.firstName,
          lastName: dto.lastName,
          gamerTag: dto.gamerTag,
          normalizedGamerTag: dto.gamerTag.toLowerCase(),
          email: dto.email,
          passwordHash,
          profile: {
            create: {
              displayName: `${dto.firstName} ${dto.lastName}`,
            },
          },
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          gamerTag: true,
          email: true,
          role: true,
          status: true,
          publisherId: true,
          profile: true,
        },
      });

      return {
        accessToken: this.createAccessToken(user.id),
        user,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = error.meta?.target;

        if (
          (Array.isArray(target) && target.includes('normalizedGamerTag')) ||
          target === 'normalizedGamerTag'
        ) {
          throw new ConflictException('This gamer tag is already in use');
        }

        throw new ConflictException(
          'An account with this email already exists',
        );
      }

      throw error;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        gamerTag: true,
        email: true,
        passwordHash: true,
        role: true,
        status: true,
        publisherId: true,
        profile: true,
      },
    });

    if (
      !user ||
      user.status !== UserStatus.active ||
      !(await argon2.verify(user.passwordHash, dto.password))
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const { passwordHash: _passwordHash, ...safeUser } = user;

    return {
      accessToken: this.createAccessToken(user.id),
      user: safeUser,
    };
  }

  private createAccessToken(userId: string) {
    return this.jwtService.sign({ sub: userId });
  }
}
