import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  OnModuleInit,
  Inject,
  Logger,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { EstadoArticulo } from '../../comun/enumeraciones/estado-articulo.enum';
import { Articulo } from './entidades/articulo.entity';
import { Etiqueta } from './entidades/etiqueta.entity';
import { CrearArticuloDto } from './dtos/crear-articulo.dto';
import { ActualizarArticuloDto } from './dtos/actualizar-articulo.dto';
import { FiltrarArticulosDto } from './dtos/filtrar-articulos.dto';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { CrearEtiquetaDto } from './dtos/crear-etiqueta.dto';
import { TiempoRealGateway } from '../tiempo-real/tiempo-real.gateway';

@Injectable()
export class ArticulosService implements OnModuleInit {
  private readonly logger = new Logger(ArticulosService.name);

  constructor(
    @InjectRepository(Articulo)
    private readonly articulos: Repository<Articulo>,
    @InjectRepository(Etiqueta)
    private readonly etiquetas: Repository<Etiqueta>,
    @Optional()
    @Inject(forwardRef(() => TiempoRealGateway))
    private readonly tiempoReal?: TiempoRealGateway,
  ) {}

  async onModuleInit(): Promise<void> {
    const predeterminadas = [
      { nombre: 'Artesanías', slug: 'artesanias' },
      { nombre: 'Alimentos', slug: 'alimentos' },
      { nombre: 'Libros', slug: 'libros' },
      { nombre: 'Herramientas', slug: 'herramientas' },
      { nombre: 'Electrónica', slug: 'electronica' },
      { nombre: 'Muebles', slug: 'muebles' },
      { nombre: 'Plantas', slug: 'plantas' },
      { nombre: 'Ropa', slug: 'ropa' },
    ];
    for (const etiqueta of predeterminadas) {
      const existente = await this.etiquetas.findOne({
        where: [{ nombre: etiqueta.nombre }, { slug: etiqueta.slug }],
      });
      if (!existente) {
        await this.etiquetas.save(this.etiquetas.create(etiqueta));
      }
    }
  }

  async listarPaginado(filtros: FiltrarArticulosDto) {
    const consulta = this.articulos
      .createQueryBuilder('articulo')
      .leftJoinAndSelect('articulo.etiquetas', 'etiqueta')
      .leftJoinAndSelect('articulo.usuario', 'dueno')
      .leftJoinAndSelect('dueno.perfil', 'perfil');

    if (filtros.tipo) {
      consulta.andWhere('articulo.tipo = :tipo', { tipo: filtros.tipo });
    }
    if (filtros.barrio) {
      consulta.andWhere('articulo.barrio LIKE :barrio', {
        barrio: `%${filtros.barrio}%`,
      });
    }
    if (filtros.estado) {
      consulta.andWhere('articulo.estado = :estado', { estado: filtros.estado });
    }
    if (filtros.etiqueta) {
      consulta.andWhere('etiqueta.slug = :etiqueta', {
        etiqueta: filtros.etiqueta,
      });
    }
    if (filtros.busqueda) {
      consulta.andWhere(
        '(articulo.titulo LIKE :busqueda OR articulo.descripcion LIKE :busqueda)',
        { busqueda: `%${filtros.busqueda}%` },
      );
    }
    const columna =
      filtros.ordenarPor === 'titulo' ? 'articulo.titulo' : 'articulo.creadoEn';
    consulta.orderBy(columna, filtros.orden).skip((filtros.pagina - 1) * filtros.limite).take(filtros.limite);
    const [elementos, total] = await consulta.getManyAndCount();
    const totalPaginas = Math.ceil(total / filtros.limite);
    const siguiente =
      filtros.pagina < totalPaginas
        ? `/api/v1/articulos?pagina=${filtros.pagina + 1}&limite=${filtros.limite}`
        : null;
    const anterior =
      filtros.pagina > 1
        ? `/api/v1/articulos?pagina=${filtros.pagina - 1}&limite=${filtros.limite}`
        : null;
    return {
      datos: {
        elementos,
        paginacion: { total, pagina: filtros.pagina, limite: filtros.limite, totalPaginas },
      },
      _enlaces: {
        self: `/api/v1/articulos?pagina=${filtros.pagina}&limite=${filtros.limite}`,
        siguiente,
        anterior,
      },
    };
  }

  async obtenerPorId(id: number) {
    const articulo = await this.articulos.findOne({
      where: { id },
      relations: { etiquetas: true, usuario: { perfil: true } },
    });
    if (!articulo) {
      throw new NotFoundException('El articulo no existe.');
    }
    return {
      ...articulo,
      _enlaces: {
        self: `/api/v1/articulos/${id}`,
        solicitar_intercambio: `/api/v1/intercambios`,
        articulos_del_barrio: `/api/v1/articulos?barrio=${encodeURIComponent(articulo.barrio)}`,
      },
    };
  }

  async crear(usuarioId: number, dto: CrearArticuloDto) {
    let etiquetas: Etiqueta[] = [];
    if (dto.etiquetasSlugs?.length) {
      etiquetas = await this.etiquetas.findBy({ slug: In(dto.etiquetasSlugs) });
      const encontradas = new Set(etiquetas.map((etiqueta) => etiqueta.slug));
      const faltantes = dto.etiquetasSlugs.filter((slug) => !encontradas.has(slug));
      if (faltantes.length) {
        throw new BadRequestException(
          `Etiquetas inexistentes: ${faltantes.join(', ')}. Consulte GET /articulos/etiquetas/catalogo.`,
        );
      }
    }
    const articulo = this.articulos.create({
      titulo: dto.titulo,
      descripcion: dto.descripcion,
      tipo: dto.tipo,
      barrio: dto.barrio,
      estado: EstadoArticulo.DISPONIBLE,
      usuario: { id: usuarioId } as Usuario,
      etiquetas,
    });
    const creado = await this.articulos.save(articulo);
    try {
      this.tiempoReal?.notificarNuevoArticuloBarrio(creado.barrio, creado);
    } catch {
      this.logger.warn(
        `No fue posible emitir la publicación del artículo ${creado.id}.`,
      );
    }
    return creado;
  }

  private verificarPropietario(articulo: Articulo, usuario: Usuario) {
    if (
      articulo.usuario.id !== usuario.id &&
      usuario.rol !== RolUsuario.ADMINISTRADOR
    ) {
      throw new ForbiddenException('Solo el propietario o un administrador puede modificar el articulo.');
    }
  }

  async actualizar(id: number, usuario: Usuario, dto: ActualizarArticuloDto) {
    const articulo = await this.articulos.findOne({
      where: { id },
      relations: { usuario: true, etiquetas: true },
    });
    if (!articulo) throw new NotFoundException('El articulo no existe.');
    this.verificarPropietario(articulo, usuario);
    if (articulo.estado !== EstadoArticulo.DISPONIBLE) {
      throw new ConflictException('El articulo ya fue reservado o completado.');
    }
    Object.assign(articulo, dto);
    if (dto.etiquetasSlugs) {
      articulo.etiquetas = await this.etiquetas.findBy({
        slug: In(dto.etiquetasSlugs),
      });
      const encontradas = new Set(articulo.etiquetas.map((etiqueta) => etiqueta.slug));
      const faltantes = dto.etiquetasSlugs.filter((slug) => !encontradas.has(slug));
      if (faltantes.length) {
        throw new BadRequestException(
          `Etiquetas inexistentes: ${faltantes.join(', ')}. Consulte GET /articulos/etiquetas/catalogo.`,
        );
      }
    }
    delete (articulo as unknown as Record<string, unknown>).etiquetasSlugs;
    return this.articulos.save(articulo);
  }

  async eliminar(id: number, usuario: Usuario): Promise<void> {
    const articulo = await this.articulos.findOne({
      where: { id },
      relations: { usuario: true },
    });
    if (!articulo) throw new NotFoundException('El articulo no existe.');
    this.verificarPropietario(articulo, usuario);
    await this.articulos.softDelete(id);
  }

  listarEtiquetas() {
    return this.etiquetas.find({ order: { nombre: 'ASC' } });
  }

  async crearEtiqueta(dto: CrearEtiquetaDto): Promise<Etiqueta> {
    const existente = await this.etiquetas.findOne({
      where: [{ nombre: dto.nombre }, { slug: dto.slug }],
    });
    if (existente) {
      throw new ConflictException('Ya existe una etiqueta con ese nombre o slug.');
    }
    return this.etiquetas.save(this.etiquetas.create(dto));
  }
}
