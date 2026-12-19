import { PartialType } from '@nestjs/swagger';
import { CreateProductoDto } from './create-producto.dto.js';

// Hereda de Create, asi que tampoco deja tocar el stock.
export class UpdateProductoDto extends PartialType(CreateProductoDto) {}
