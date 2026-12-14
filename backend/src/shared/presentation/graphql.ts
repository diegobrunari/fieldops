import { Type } from '@nestjs/common';
import { Field, Int, ObjectType } from '@nestjs/graphql';

/**
 * Tipo de página genérico do schema GraphQL. Cada módulo declara o seu
 * (`class CustomerPage extends Paginated(CustomerType) {}`), porque o GraphQL
 * não tem generics: cada página vira um tipo concreto no schema.
 */
export function Paginated<T>(item: Type<T>) {
  @ObjectType({ isAbstract: true })
  abstract class PageType {
    @Field(() => [item]) items!: T[];
    @Field(() => Int) total!: number;
    @Field(() => Int) page!: number;
    @Field(() => Int) pageSize!: number;
  }
  return PageType;
}
