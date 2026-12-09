// "আমার অর্ডার" পেজ টেস্ট করার জন্য ডেমো অর্ডার।
// চালান: node --env-file=.env prisma/seed-demo-orders.js
// আবার চালালে আগের DEMO- অর্ডারগুলো মুছে নতুন করে তৈরি হয় (ইডেমপোটেন্ট)।
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const TARGET_EMAILS = ["nlnazmulchowdhury@gmail.com", "customer@shopdesh.com"];
const DEMO_PREFIX = "DEMO-";

// সেলার আইডি শপের নাম থেকে নেওয়া হয়, তাই শপ বদলালেও স্ক্রিপ্ট চলে।
async function resolveSellers() {
  const sellers = await prisma.sellerProfile.findMany({ include: { shop: true } });
  const byShop = new Map(sellers.map((s) => [s.shop?.name ?? "", s.id]));
  return byShop;
}

function makeDemoOrders(sellers) {
  const demoStore = sellers.get("Demo Store") ?? null;

  // প্রতিটি অর্ডারে যেসব প্রোডাক্ট থাকবে (টাইটেল দিয়ে ম্যাচ করা হয়)
  return [
    {
      orderNumber: "DEMO-1041",
      status: "DELIVERED",
      paymentMethod: "BKASH",
      paymentStatus: "PAID",
      daysAgo: 9,
      shippingAddress: "বাড়ি ১২, রোড ৫, ধানমন্ডি, ঢাকা",
      subOrders: [
        {
          sellerId: demoStore,
          shipment: { status: "DELIVERED", partner: "PATHOA", trackingCode: "PTH-88214" },
          items: [
            { title: "Wireless Noise Cancelling Headphones", quantity: 1 },
            { title: "Organic Face Serum with Vitamin C", quantity: 2 },
          ],
        },
        {
          sellerId: null,
          shipment: { status: "DELIVERED", partner: "REDX", trackingCode: "RDX-55190" },
          items: [{ title: "Premium Basmati Rice (5kg)", quantity: 1 }],
        },
      ],
      history: [
        ["PENDING", "CONFIRMED"],
        ["CONFIRMED", "PROCESSING"],
        ["PROCESSING", "PACKED"],
        ["PACKED", "SHIPPED"],
        ["SHIPPED", "DELIVERED"],
      ],
    },
    {
      orderNumber: "DEMO-1042",
      status: "SHIPPED",
      paymentMethod: "COD",
      paymentStatus: "PENDING",
      daysAgo: 2,
      shippingAddress: "ফ্ল্যাট ৪বি, হাউস ৭, উত্তরা সেক্টর ১১, ঢাকা",
      subOrders: [
        {
          sellerId: demoStore,
          shipment: { status: "IN_TRANSIT", partner: "STEADFAST", trackingCode: "SF-70213" },
          items: [{ title: "Smartphone X200 Pro 5G", quantity: 1 }],
        },
      ],
      history: [
        ["PENDING", "CONFIRMED"],
        ["CONFIRMED", "PACKED"],
        ["PACKED", "SHIPPED"],
      ],
    },
    {
      orderNumber: "DEMO-1043",
      status: "PACKED",
      paymentMethod: "SSLCOMMERZ",
      paymentStatus: "PAID",
      daysAgo: 1,
      shippingAddress: "সড়ক ৯, বাড়ি ২৩, বনশ্রী, ঢাকা",
      subOrders: [
        {
          sellerId: demoStore,
          shipment: { status: "PICKED_UP", partner: "PATHOA", trackingCode: "PTH-91455" },
          items: [
            { title: "Herbal Hair Oil (200ml)", quantity: 3 },
            { title: "Ceramic Dinner Set (24 Pieces)", quantity: 1 },
          ],
        },
      ],
      history: [
        ["PENDING", "CONFIRMED"],
        ["CONFIRMED", "PROCESSING"],
        ["PROCESSING", "PACKED"],
      ],
    },
    {
      orderNumber: "DEMO-1044",
      status: "PENDING",
      paymentMethod: "COD",
      paymentStatus: "PENDING",
      daysAgo: 0,
      shippingAddress: "মিরপুর ১০, ব্লক সি, ঢাকা",
      subOrders: [
        {
          sellerId: demoStore,
          shipment: null,
          items: [{ title: "Yoga Mat with Carry Bag", quantity: 1 }],
        },
      ],
      history: [["PENDING", "PENDING"]],
    },
    {
      orderNumber: "DEMO-1045",
      status: "CANCELLED",
      paymentMethod: "COD",
      paymentStatus: "PENDING",
      daysAgo: 5,
      shippingAddress: "চট্টগ্রাম, আগ্রাবাদ, কলোনি রোড",
      subOrders: [
        {
          sellerId: demoStore,
          shipment: null,
          items: [{ title: "Men's Cotton Panjabi", quantity: 1 }],
        },
      ],
      history: [
        ["PENDING", "CONFIRMED"],
        ["CONFIRMED", "CANCELLED"],
      ],
    },
  ];
}

async function createOrder(user, demo, productsByTitle, orderNumber) {
  const createdAt = new Date(Date.now() - demo.daysAgo * 24 * 60 * 60 * 1000);

  const lines = demo.subOrders.map((sub) =>
    sub.items.map((item) => {
      const product = productsByTitle.get(item.title);
      if (!product) throw new Error(`প্রোডাক্ট পাওয়া যায়নি: ${item.title}`);
      return { product, quantity: item.quantity };
    })
  );

  const subtotal = lines
    .flat()
    .reduce((sum, line) => sum + Number(line.product.price) * line.quantity, 0);
  const shippingCharge = 60;
  const total = subtotal + shippingCharge;

  const parent = await prisma.order.create({
    data: {
      orderNumber,
      userId: user.id,
      status: demo.status,
      subtotal,
      shippingCharge,
      discount: 0,
      total,
      deliveryMethod: "STANDARD",
      paymentMethod: demo.paymentMethod,
      paymentStatus: demo.paymentStatus,
      shippingName: user.name,
      shippingPhone: "01700000000",
      shippingAddress: demo.shippingAddress,
      createdAt,
      payment: {
        create: {
          method: demo.paymentMethod,
          status: demo.paymentStatus,
          amount: total,
        },
      },
    },
  });

  for (let i = 0; i < demo.subOrders.length; i += 1) {
    const sub = demo.subOrders[i];
    const subSubtotal = lines[i].reduce(
      (sum, line) => sum + Number(line.product.price) * line.quantity,
      0
    );

    await prisma.order.create({
      data: {
        orderNumber: `${orderNumber}-${i + 1}`,
        parentId: parent.id,
        userId: user.id,
        sellerId: sub.sellerId ?? null,
        status: demo.status,
        subtotal: subSubtotal,
        shippingCharge: 0,
        discount: 0,
        createdAt,
        items: {
          create: lines[i].map((line) => ({
            productId: line.product.id,
            title: line.product.title,
            price: line.product.price,
            quantity: line.quantity,
            sellerId: sub.sellerId ?? null,
          })),
        },
        ...(sub.shipment
          ? {
              shipment: {
                create: {
                  partner: sub.shipment.partner,
                  trackingCode: sub.shipment.trackingCode,
                  status: sub.shipment.status,
                  shippedAt: sub.shipment.status === "PENDING" ? null : createdAt,
                  deliveredAt: sub.shipment.status === "DELIVERED" ? createdAt : null,
                },
              },
            }
          : {}),
      },
    });
  }

  for (const [fromStatus, toStatus] of demo.history) {
    await prisma.orderStatusHistory.create({
      data: {
        orderId: parent.id,
        fromStatus,
        toStatus,
        changedByRole: "SYSTEM",
        note: "ডেমো ডেটা",
        createdAt,
      },
    });
  }

  return parent;
}

async function main() {
  const users = await prisma.user.findMany({
    where: { email: { in: TARGET_EMAILS } },
    select: { id: true, name: true, email: true },
  });
  if (users.length === 0) {
    throw new Error(`কোনো ইউজার পাওয়া যায়নি: ${TARGET_EMAILS.join(", ")}`);
  }

  const products = await prisma.product.findMany({
    select: { id: true, title: true, price: true },
  });
  const productsByTitle = new Map(products.map((p) => [p.title, p]));

  // আগের ডেমো অর্ডার সরিয়ে ফেলা হয় — চাইল্ড অর্ডার, আইটেম, পেমেন্ট ক্যাসকেডে যায়
  const removed = await prisma.order.deleteMany({
    where: { orderNumber: { startsWith: DEMO_PREFIX } },
  });

  const sellers = await resolveSellers();
  const demos = makeDemoOrders(sellers);

  for (const [userIndex, user] of users.entries()) {
    for (const demo of demos) {
      // অর্ডার নম্বর প্রতিটি ইউজারের জন্য আলাদা — same ডেমো সেট দুই অ্যাকাউন্টে
      const orderNumber = `DEMO-${userIndex + 1}-${demo.orderNumber.slice("DEMO-".length)}`;
      await createOrder(user, demo, productsByTitle, orderNumber);
    }
    console.log(`✓ ${user.email} (${user.name}) → ${demos.length}টি ডেমো অর্ডার`);
  }

  console.log(`পুরোনো ডেমো অর্ডার মুছে ফেলা হয়েছে: ${removed.count}টি (চাইল্ড সহ)`);
  console.log(`মোট অর্ডার এখন: ${await prisma.order.count()}`);
}

main()
  .catch(async (error) => {
    console.error("ডেমো অর্ডার তৈরি ব্যর্থ:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
