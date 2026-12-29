import { useEffect, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { ListResponse, ProductDetail, Review } from '../api/types';
import { ReviewComposer } from '../reviews/ReviewComposer';
import reviewStyles from '../reviews/Reviews.module.css';
import { ErrorState, Spinner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { Price } from '../components/Price';
import { ProductImage } from '../components/ProductImage';
import { resolveImages } from '../lib/productImages';
import { PurchasePanel } from '../components/PurchasePanel';
import { StarRating } from '../components/StarRating';
import { useFetch } from '../hooks/useFetch';
import { categoryHref } from '../components/CategoryNav';
import { formatDate, pluralise } from '../lib/format';
import { totalPagesOf } from '../lib/pagination';
import { useDocumentTitle } from '../lib/useDocumentTitle';
import styles from './ProductDetailPage.module.css';
import statusStyles from '../components/StatusPage.module.css';

type TabId = 'description' | 'specs' | 'reviews';

const TABS: { id: TabId; label: string }[] = [
  { id: 'description', label: 'Description' },
  { id: 'specs', label: 'Specs' },
  { id: 'reviews', label: 'Reviews' },
];

/** The backdrop beside the main picture on phones, in the colours of the category's illustrations. */
const BACKDROPS: Record<string, string | undefined> = {
  Electronics: styles.backdropElectronics,
  Clothing: styles.backdropClothing,
  Home: styles.backdropHome,
  Sports: styles.backdropSports,
  Books: styles.backdropBooks,
  Toys: styles.backdropToys,
};

export function ProductDetailPage() {
  const { id } = useParams();
  const validId = id !== undefined && /^[1-9]\d{0,8}$/.test(id);
  const result = useFetch<ProductDetail>(validId ? `/api/products/${id}` : null);

  if (!validId) return <ProductNotFound />;
  if (result.status === 'loading') {
    return (
      <div>
        <h1 className="visually-hidden">Product details</h1>
        <Spinner label="Loading product" />
      </div>
    );
  }
  if (result.status === 'error') {
    if (result.error.status === 404) return <ProductNotFound />;
    return (
      <div>
        <h1 className="visually-hidden">Product details</h1>
        <ErrorState message={result.error.message} onRetry={result.retry} />
      </div>
    );
  }
  return <ProductView key={result.data.id} product={result.data} />;
}

function ProductNotFound() {
  useDocumentTitle('Product not found');
  return (
    <section aria-labelledby="not-found-heading" className={statusStyles.page} data-testid="product-not-found">
      <h1 id="not-found-heading">Product not found</h1>
      <p>We could not find that product. It may have been removed.</p>
      <p>
        <Link to="/products">Browse all products</Link>
      </p>
    </section>
  );
}

function ProductView({ product: initialProduct }: { product: ProductDetail }) {
  const location = useLocation();
  const [product, setProduct] = useState(initialProduct);
  useDocumentTitle(product.name);
  const [imageIndex, setImageIndex] = useState(0);
  // A link ending in #reviews (from an order) opens the Reviews tab directly.
  const [tab, setTab] = useState<TabId>(location.hash === '#reviews' ? 'reviews' : 'description');
  // An uploaded image replaces the illustrations: the product then has exactly one picture.
  const count = resolveImages(product).length;

  useEffect(() => {
    if (location.hash === '#reviews') document.getElementById('tab-reviews')?.scrollIntoView({ block: 'start' });
  }, [location.hash]);

  /** After a review is posted the rating summary and distribution must change, so the product is fetched again. */
  async function refreshProduct() {
    try {
      setProduct(await api<ProductDetail>(`/api/products/${product.id}`));
    } catch {
      // The old summary stays; the next visit shows the new numbers.
    }
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const current = TABS.findIndex((t) => t.id === tab);
    let next = current;
    if (event.key === 'ArrowRight') next = (current + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') next = (current - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    else return;
    const target = TABS[next];
    if (!target) return;
    event.preventDefault();
    setTab(target.id);
    document.getElementById(`tab-${target.id}`)?.focus();
  }

  return (
    <article className={styles.page}>
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <Link to="/products">Products</Link> / <Link to={categoryHref(product.category)}>{product.category}</Link>
      </nav>

      <div className={styles.top}>
        <div className={styles.gallery}>
          <div className={`${styles.main} ${BACKDROPS[product.category] ?? ''}`} data-testid="gallery-main">
            <ProductImage key={imageIndex} item={product} index={imageIndex} priority />
          </div>
          <ul className={styles.thumbs} aria-label="Product images">
            {Array.from({ length: count }, (_, i) => (
              <li key={i}>
                <button
                  type="button"
                  className={i === imageIndex ? `${styles.thumb} ${styles.thumbActive}` : styles.thumb}
                  aria-label={`Show image ${i + 1} of ${count}`}
                  aria-pressed={i === imageIndex}
                  onClick={() => setImageIndex(i)}
                  data-testid={`gallery-thumb-${i + 1}`}
                >
                  <ProductImage item={product} index={i} decorative priority />
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.info}>
          <h1 className={styles.title}>{product.name}</h1>
          <p className={styles.meta}>
            {product.category} / {product.subcategory}
          </p>
          <p className={styles.price}>
            <Price priceCents={product.priceCents} salePriceCents={product.salePriceCents} />
          </p>
          <p className={styles.rating}>
            <StarRating rating={product.rating} showCount={false} />{' '}
            {product.rating.count > 0 && (
              <button type="button" className={styles.linkButton} onClick={() => setTab('reviews')}>
                {pluralise(product.rating.count, 'review')}
              </button>
            )}
          </p>
          <PurchasePanel product={product} idPrefix="pd" />
          <ul className={styles.trust}>
            <li className={styles.trustSecure}>Secure checkout</li>
            <li className={styles.trustReturns}>30-day returns</li>
            <li className={styles.trustShips}>Ships in 2–3 days</li>
          </ul>
        </div>
      </div>

      <section className={styles.tabs} aria-label="Product information">
        <div role="tablist" aria-label="Product information" className={styles.tabList}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              className={tab === t.id ? `${styles.tab} ${styles.tabActive}` : styles.tab}
              onClick={() => setTab(t.id)}
              onKeyDown={onTabKeyDown}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className={styles.panel} tabIndex={0}>
          {tab === 'description' && (
            <>
              <h2>Description</h2>
              <p>{product.description}</p>
            </>
          )}
          {tab === 'specs' && (
            <>
              <h2>Specifications</h2>
              {product.specs.length === 0 ? (
                <p>No specifications are listed for this product.</p>
              ) : (
                <table className={styles.specs}>
                  <tbody>
                    {product.specs.map((s) => (
                      <tr key={s.label}>
                        <th scope="row">{s.label}</th>
                        <td>{s.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          {tab === 'reviews' && <ReviewsTab product={product} onReviewPosted={() => void refreshProduct()} />}
        </div>
      </section>
    </article>
  );
}

const REVIEW_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'highest', label: 'Highest rated' },
  { value: 'lowest', label: 'Lowest rated' },
] as const;

function ReviewsTab({ product, onReviewPosted }: { product: ProductDetail; onReviewPosted: () => void }) {
  const [sort, setSort] = useState<(typeof REVIEW_SORTS)[number]['value']>('newest');
  const [page, setPage] = useState(1);
  const result = useFetch<ListResponse<Review>>(`/api/products/${product.id}/reviews?sort=${sort}&page=${page}`);

  return (
    <>
      <h2>Customer reviews</h2>
      <ReviewComposer
        productId={product.id}
        onPosted={() => {
          // The new review is the newest, so show the newest-first list from page 1.
          setSort('newest');
          setPage(1);
          result.retry();
          onReviewPosted();
        }}
      />
      <div className={styles.summary} data-testid="rating-summary">
        <StarRating rating={product.rating} showCount={false} />{' '}
        {product.rating.average !== null && (
          <span>
            out of 5, {pluralise(product.rating.count, 'review')}
          </span>
        )}
      </div>
      {product.rating.count > 0 && (
        <ul className={styles.distribution} aria-label="Reviews by rating">
          {([5, 4, 3, 2, 1] as const).map((n) => (
            <li key={n} style={{ '--share': `${(product.ratingDistribution[String(n) as '1' | '2' | '3' | '4' | '5'] / product.rating.count) * 100}%` } as CSSProperties}>
              {pluralise(n, 'star')}: {product.ratingDistribution[String(n) as '1' | '2' | '3' | '4' | '5']}
            </li>
          ))}
        </ul>
      )}

      {product.rating.count > 0 && (
        <div className={styles.sortRow}>
          <label htmlFor="review-sort">Sort reviews</label>
          <select
            id="review-sort"
            className="control"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as typeof sort);
              setPage(1);
            }}
            data-testid="review-sort"
          >
            {REVIEW_SORTS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {result.status === 'loading' && <Spinner label="Loading reviews" />}
      {result.status === 'error' && <ErrorState message={result.error.message} onRetry={result.retry} />}
      {result.status === 'success' && result.data.total === 0 && <p data-testid="no-reviews">There are no reviews for this product yet.</p>}
      {result.status === 'success' && result.data.total > 0 && (
        <>
          <ul className={styles.reviews} data-testid="review-list">
            {result.data.data.map((r) => (
              <li key={r.id} className={styles.review}>
                <article aria-labelledby={`review-title-${r.id}`}>
                  <p className={styles.reviewHead}>
                    <StarRating rating={{ average: r.rating, count: 1 }} showCount={false} ariaLabel={`${r.rating} out of 5 stars`} />
                  </p>
                  <h3 id={`review-title-${r.id}`} className={styles.reviewTitle}>
                    {r.title}
                  </h3>
                  <p className={styles.reviewMeta}>
                    {r.authorName} on {formatDate(r.createdAt)}
                  </p>
                  <p>{r.body}</p>
                  {r.imagePath && (
                    <img
                      src={r.imagePath}
                      alt={`Photo from ${r.authorName}'s review`}
                      className={reviewStyles.reviewImage}
                      loading="lazy"
                      data-testid="review-image"
                    />
                  )}
                </article>
              </li>
            ))}
          </ul>
          <Pagination
            label="Reviews pagination"
            page={result.data.page}
            totalPages={totalPagesOf(result.data.total, result.data.pageSize)}
            onChange={setPage}
          />
        </>
      )}
    </>
  );
}
