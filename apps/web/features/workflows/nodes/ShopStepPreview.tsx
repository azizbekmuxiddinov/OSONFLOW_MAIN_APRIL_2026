import { isAvailable } from '@workspace/backend/lib/shop';

import { useWorkflowShop } from '../lib/shop-context';
import type {
  BlockStep,
  OrderNodeData,
  ProductsNodeData,
  WaitNodeData,
} from '../lib/types';
import { ORDER_DETAIL_NAMES } from '../lib/shop-steps';
import NodeText from './NodeText';

const plainText = (html: string) =>
  html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const ProductsPreview = ({ data }: { data: ProductsNodeData }) => {
  const { products } = useWorkflowShop();
  const text = plainText(data.text ?? '');
  const chosen = (data.productIds ?? [])
    .map((id) => products?.find((product) => product._id === id))
    .filter((product) => product !== undefined);

  return (
    <>
      {text ? (
        <span className="block-step-summary">
          <NodeText text={text} />
        </span>
      ) : null}
      {data.source === 'chosen' ? (
        chosen.length > 0 ? (
          <span className="shop-step-names">
            {chosen.map((product) => (
              <span
                key={product._id}
                data-off={!product.isActive || !isAvailable(product)}
                translate="no"
              >
                {product.name}
              </span>
            ))}
          </span>
        ) : products || (data.productIds ?? []).length === 0 ? (
          <span className="block-step-summary">No products chosen yet</span>
        ) : null
      ) : (
        <span className="block-step-summary">
          {data.source === 'newest'
            ? 'The newest products'
            : 'Products that match'}
          {data.source === 'newest' ? null : (
            <>
              {' '}
              <NodeText text={data.query?.trim() || '{{lastInput}}'} />
            </>
          )}
        </span>
      )}
    </>
  );
};

const OrderPreview = ({ data }: { data: OrderNodeData }) => {
  const { products } = useWorkflowShop();
  const product = products?.find((entry) => entry._id === data.productId);
  const questions = ORDER_DETAIL_NAMES.map((detail) =>
    plainText(data.details?.[detail]?.question ?? '')
  ).filter(Boolean);

  return (
    <>
      <span className="block-step-summary" translate={product ? 'no' : undefined}>
        <NodeText
          text={product?.name ?? (data.product?.trim() || '{{product}}')}
        />
      </span>
      {questions.length > 0 ? (
        questions.map((question, index) => (
          <span className="block-step-summary" key={index}>
            <NodeText text={question} />
          </span>
        ))
      ) : (
        <span className="block-step-summary">
          Asks the size, amount, name, phone and address
        </span>
      )}
      {data.promoCode?.trim() ? (
        <span className="block-step-summary">
          <NodeText text={data.promoCode} />
        </span>
      ) : null}
    </>
  );
};

/** "2 days", as one phrase the page translator knows. */
export const waitLength = ({ amount, unit }: WaitNodeData) => {
  const count = Number.isFinite(amount) ? amount : 0;
  return `${count} ${count === 1 ? unit.slice(0, -1) : unit}`;
};

export const isShopPreview = (step: BlockStep) =>
  step.type === 'products' || step.type === 'order' || step.type === 'wait';

/** What a shop step will do, in the words its author gave it. */
const ShopStepPreview = ({ step }: { step: BlockStep }) => {
  switch (step.type) {
    case 'products':
      return <ProductsPreview data={step.data as ProductsNodeData} />;
    case 'order':
      return <OrderPreview data={step.data as OrderNodeData} />;
    default:
      return (
        <span className="block-step-summary">
          {waitLength(step.data as WaitNodeData)}
        </span>
      );
  }
};

export default ShopStepPreview;
