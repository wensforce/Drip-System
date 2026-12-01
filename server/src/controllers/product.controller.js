import { prisma } from "../lib/prisma.js";
import {
  conflict,
  created,
  noContent,
  notFound,
  ok,
  serverError,
} from "../utils/response.js";

const PAGE_SIZE = 50;

export const createProduct = async (req, res) => {
  try {
    const { name, description } = req.body;
    const trimmedName = String(name).trim();

    const existing = await prisma.product.findUnique({
      where: { name: trimmedName },
    });
    if (existing) {
      return conflict(res, "A product with this name already exists");
    }

    const product = await prisma.product.create({
      data: {
        name: trimmedName,
        description:
          description === undefined || description === null
            ? null
            : String(description).trim() || null,
      },
    });

    return created(res, product, "Product created successfully");
  } catch (error) {
    console.error("createProduct error:", error);
    return serverError(res, "Failed to create product");
  }
};

export const listProducts = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const skip = (page - 1) * PAGE_SIZE;
    const search = req.query.search?.trim();

    const where = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: { name: "asc" },
        skip,
        take: PAGE_SIZE,
      }),
      prisma.product.count({ where }),
    ]);

    return ok(res, {
      items,
      page,
      pageSize: PAGE_SIZE,
      total,
      totalPages: Math.ceil(total / PAGE_SIZE) || 1,
    });
  } catch (error) {
    console.error("listProducts error:", error);
    return serverError(res, "Failed to list products");
  }
};

export const getProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return notFound(res, "Product not found");
    }
    return ok(res, product);
  } catch (error) {
    console.error("getProduct error:", error);
    return serverError(res, "Failed to get product");
  }
};

export const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;
    const trimmedName = String(name).trim();

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return notFound(res, "Product not found");
    }

    const nameTaken = await prisma.product.findFirst({
      where: { name: trimmedName, NOT: { id } },
    });
    if (nameTaken) {
      return conflict(res, "A product with this name already exists");
    }

    const product = await prisma.product.update({
      where: { id },
      data: {
        name: trimmedName,
        description:
          description === undefined || description === null
            ? null
            : String(description).trim() || null,
      },
    });

    return ok(res, product, "Product updated successfully");
  } catch (error) {
    console.error("updateProduct error:", error);
    return serverError(res, "Failed to update product");
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await prisma.product.findUnique({
      where: { id },
      include: { _count: { select: { drips: true } } },
    });
    if (!existing) {
      return notFound(res, "Product not found");
    }

    if (existing._count.drips > 0) {
      return conflict(
        res,
        "Cannot delete product that is linked to drips. Reassign or remove those drips first."
      );
    }

    await prisma.product.delete({ where: { id } });
    return noContent(res);
  } catch (error) {
    console.error("deleteProduct error:", error);
    return serverError(res, "Failed to delete product");
  }
};
