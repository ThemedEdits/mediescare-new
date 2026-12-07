import { getCatalog } from '@/lib/db';
import LandscapeSlider from '@/components/LandscapeSlider';
import ShopByCategory from '@/components/ShopByCategory';
import ProductGridSection from '@/components/ProductGridSection';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'MediesCare Online Pharmacy | Genuine Medicines & Fast Local Delivery',
  description:
    'Shop authentic medicines, OTC healthcare, baby care, and wellness essentials with fast doorstep delivery from MediesCare Online Pharmacy.',
  openGraph: {
    title: 'MediesCare Online Pharmacy | Genuine Medicines & Fast Local Delivery',
    description:
      'Shop authentic medicines, OTC healthcare, baby care, and wellness essentials with fast doorstep delivery.',
    images: [{ url: '/og-preview.jpg', width: 1080, height: 1080, alt: 'MediesCare Online Pharmacy Store' }],
  },
};

export default async function HomePage() {
  const { products, categories } = await getCatalog({});
  const featured = products.filter((p) => p.featured).slice(0, 4);
  const topCatalog = products.slice(0, 8);

  return (
    <div className="pb-12">
      <LandscapeSlider />

      <ShopByCategory categories={categories} />

      {featured.length > 0 && (
        <ProductGridSection
          eyebrow="Special Offers"
          title="Featured Deals & Specials"
          subtitle="Save more on handpicked medicines, wellness packs, and daily essentials."
          products={featured}
          viewAllHref="/catalog?featured=true"
        />
      )}

      <ProductGridSection
        eyebrow="Patient Favorites"
        title="Popular Medicines & Healthcare"
        subtitle="Trusted everyday treatments and genuine health essentials ready for fast doorstep delivery."
        products={topCatalog}
        viewAllHref="/catalog"
        emptyHeading="Catalog Updating Soon"
        emptyMessage="Our pharmacy team is currently adding fresh healthcare essentials. Please check back shortly or upload your prescription directly."
      />
    </div>
  );
}
