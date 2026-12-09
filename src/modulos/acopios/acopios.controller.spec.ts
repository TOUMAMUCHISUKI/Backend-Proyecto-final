import { ConfigService } from '@nestjs/config';
import { ForbiddenException, INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PassportModule } from '@nestjs/passport';
import request = require('supertest');
import { GuardiaRoles } from '../../comun/guardias/guardia-roles.guard';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { EstrategiaJwt } from '../autenticacion/estrategias/estrategia-jwt.strategy';
import { ArticulosController } from '../articulos/articulos.controller';
import { ArticulosService } from '../articulos/articulos.service';
import { UsuariosController } from '../usuarios/usuarios.controller';
import { UsuariosService } from '../usuarios/usuarios.service';
import { AcopiosController } from './acopios.controller';
import { AcopiosService } from './acopios.service';

describe('AcopiosController guards (Nest test application)', () => {
  const secreto = 'secreto-prueba-acopios-32-caracteres';
  const puntoDto = {
    nombre: 'Punto Centro',
    descripcion: 'Recepción de materiales reciclables.',
    barrio: 'Centro',
    direccionReferencia: 'Parque principal',
    tipoMaterial: 'Plástico',
    capacidadMaximaKg: 20,
  };
  let app: INestApplication;
  let jwt: JwtService;

  const acopios = {
    listarPuntos: jest.fn().mockResolvedValue({ datos: [] }),
    crearPunto: jest.fn().mockResolvedValue({ id: 1 }),
    actualizarPunto: jest.fn().mockImplementation(
      async (_id: number, usuario: { id: number; rol: RolUsuario }) => {
        if (
          usuario.rol === RolUsuario.ADMINISTRADOR ||
          (usuario.rol === RolUsuario.GESTOR_ACOPIO && usuario.id === 22)
        ) {
          return { id: 1 };
        }
        throw new ForbiddenException(
          'Solo el gestor propietario puede actualizar este punto.',
        );
      },
    ),
    registrarAporte: jest.fn().mockResolvedValue({ id: 9 }),
  };
  const articulos = {
    crearEtiqueta: jest.fn().mockResolvedValue({ id: 2 }),
  };
  const usuarios = {
    cambiarRol: jest.fn().mockResolvedValue({ id: 22 }),
  };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({ secret: secreto }),
      ],
      controllers: [
        AcopiosController,
        ArticulosController,
        UsuariosController,
      ],
      providers: [
        GuardiaRoles,
        EstrategiaJwt,
        {
          provide: ConfigService,
          useValue: { getOrThrow: () => secreto },
        },
        { provide: AcopiosService, useValue: acopios },
        { provide: ArticulosService, useValue: articulos },
        { provide: UsuariosService, useValue: usuarios },
      ],
    }).compile();

    app = modulo.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
    jwt = modulo.get(JwtService);
  });

  afterAll(async () => {
    await app.close();
  });

  function token(rol: RolUsuario, id = 22): string {
    return jwt.sign({
      sub: id,
      correo: `usuario-${id}@example.org`,
      rol,
    });
  }

  it('mantiene público el listado de puntos', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/acopios/puntos')
      .expect(200);
  });

  it('ejecuta JWT antes de roles y autoriza administrador y gestor al crear', async () => {
    const gestor = token(RolUsuario.GESTOR_ACOPIO);
    const administrador = token(RolUsuario.ADMINISTRADOR, 1);
    const usuario = token(RolUsuario.USUARIO, 3);

    await request(app.getHttpServer())
      .post('/api/v1/acopios/puntos')
      .send(puntoDto)
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/acopios/puntos')
      .set('Authorization', 'Bearer token-invalido')
      .send(puntoDto)
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/acopios/puntos')
      .set('Authorization', `Bearer ${usuario}`)
      .send(puntoDto)
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/v1/acopios/puntos')
      .set('Authorization', `Bearer ${gestor}`)
      .send(puntoDto)
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/v1/acopios/puntos')
      .set('Authorization', `Bearer ${administrador}`)
      .send(puntoDto)
      .expect(201);
  });

  it('permite al gestor propietario y rechaza al gestor ajeno en PATCH', async () => {
    await request(app.getHttpServer())
      .patch('/api/v1/acopios/puntos/1')
      .set(
        'Authorization',
        `Bearer ${token(RolUsuario.ADMINISTRADOR, 1)}`,
      )
      .send({ activo: true })
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/v1/acopios/puntos/1')
      .set('Authorization', `Bearer ${token(RolUsuario.GESTOR_ACOPIO, 22)}`)
      .send({ activo: false })
      .expect(200);
    await request(app.getHttpServer())
      .patch('/api/v1/acopios/puntos/1')
      .set('Authorization', `Bearer ${token(RolUsuario.GESTOR_ACOPIO, 23)}`)
      .send({ activo: false })
      .expect(403);
    await request(app.getHttpServer())
      .patch('/api/v1/acopios/puntos/1')
      .set('Authorization', `Bearer ${token(RolUsuario.USUARIO, 3)}`)
      .send({ activo: false })
      .expect(403);
  });

  it('admite aportes para cualquier usuario autenticado y bloquea solicitudes anónimas', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/acopios/puntos/1/aportes')
      .send({ cantidadKg: 0.5, descripcion: 'Botellas limpias' })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/acopios/puntos/1/aportes')
      .set('Authorization', `Bearer ${token(RolUsuario.USUARIO, 3)}`)
      .send({ cantidadKg: 0.5, descripcion: 'Botellas limpias' })
      .expect(201);
  });

  it('mantiene protegidas las rutas administrativas existentes de artículos y usuarios', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/articulos/etiquetas')
      .set('Authorization', `Bearer ${token(RolUsuario.GESTOR_ACOPIO)}`)
      .send({ nombre: 'Prueba', slug: 'prueba' })
      .expect(403);
    await request(app.getHttpServer())
      .post('/api/v1/articulos/etiquetas')
      .set('Authorization', `Bearer ${token(RolUsuario.ADMINISTRADOR, 1)}`)
      .send({ nombre: 'Prueba', slug: 'prueba' })
      .expect(201);

    await request(app.getHttpServer())
      .patch('/api/v1/usuarios/22/rol')
      .set('Authorization', `Bearer ${token(RolUsuario.GESTOR_ACOPIO)}`)
      .send({ rol: RolUsuario.USUARIO })
      .expect(403);
    await request(app.getHttpServer())
      .patch('/api/v1/usuarios/22/rol')
      .set('Authorization', `Bearer ${token(RolUsuario.ADMINISTRADOR, 1)}`)
      .send({ rol: RolUsuario.USUARIO })
      .expect(200);
  });
});
