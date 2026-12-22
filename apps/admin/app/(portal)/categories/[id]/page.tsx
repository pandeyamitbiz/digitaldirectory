import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CategoryForm } from '@/components/category-form';
import { DeleteForm } from '@/components/ui';
import { api } from '@/lib/api';
import type { CategoryDetail, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Category' };

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { items } = await api<Page<CategoryDetail>>('/admin/categories');
  const category = items.find((c) => c.id === id);
  if (!category) notFound();
  return (
    <>
      <h1>{category.name}</h1>
      <CategoryForm
        key={JSON.stringify(category)}
        kind={category.kind}
        category={category}
        siblings={items.filter((c) => c.kind === category.kind)}
      />
      <DeleteForm
        record="category"
        id={id}
        blocked={
          category.uses + category.children > 0
            ? 'Other records use this category. Switch it off instead.'
            : undefined
        }
      >
        This removes {category.name} for good.
      </DeleteForm>
    </>
  );
}
