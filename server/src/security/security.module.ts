import { Global, Module } from '@nestjs/common';
import { CredentialService } from './credential.service.js';

@Global()
@Module({ providers: [CredentialService], exports: [CredentialService] })
export class SecurityModule {}
