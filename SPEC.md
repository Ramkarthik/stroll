# Stroll
A new way to wander and shop

## Idea

People shop ecommerce stores as a normal website. We are giving them a virtual store they can walk in, look at products, ask questions about it to an AI, or talk to one of the store associates who are also walking in the store and ask them for their recommendations or where a particular product is. They can add products to a virtual cart and when they click checkout, it redirects to the brand's checkout page. We will start this with Shopify first.

### Setup

A virtual store with different aisles for different categories of products and store associates walking there. We should also have other shoppers browsing products or just standing and talking to make it look real, maybe one or two customers stand in the billing counter (need to keep changing, not the same people).

A consumer walks into the store and they can spot the differnt sections immediately. They can walk inside sections and turn left or right to see the shelves on either side. They can turn fully left or fully right to see the products in that shelf. They can click on a product to enter the details mode where they see the title, image, cost, description, add to cart. They should also see a button called "Ask help", a store associate should join immediately. The user should be able to ask questions about the product, and the store associate will user the product details and their domain knowledge to answer the question. For products like Skincare, they should always tell the customer to check with their doctor, especially when dealing with allergies or skin concerns. The associate should only answer questions related to the product or the domain. They should not answer questions that can be vulgar or political. They can and should always offer salutations and be very pleasant and hospitable in their responses. If a customer asks them where a particular product is, they should ask them to follow and take them to the aisle that has the product. If the store doesn't have the product, tell them they don't have it.

### Tech stack

This is for a hackathon so we must use:
1. Convex for the backend (actions, scheduler, db, etc)
2. Assembly AI for the associate to talk if the user wants to talk instead of type
3. Sentry for errors
4. If we need a way to extract brand information, product descriptions, FAQs when we initially add a store, we should use Anchor Browser

Apart from this, let us use Three.js + React Three Fiber for creating the virtual store unless you have a different recommendation. We should have the store as a shell. The colors inside the store should come from the brand colors, the product catalog and images should come from the Shopify store and stored in Convex for that brand so that if we use an existing brand URL, we can simply load the products and the config without regenerating.

### Phase 0

Let's not build any backend yet. Let's build the store, the central shopper (they can choose their gender - Male | Female | Prefer not to say) and we can model them based on that, the store associates, the aisles, the checkout counter, staff, other shoppers, etc. For product catalog, generate a fake JSON product catalog.