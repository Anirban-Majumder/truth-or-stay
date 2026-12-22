"""Materials shared by the models. Names are read by src/world/materials.ts."""

from kit import material


def wood():
    return material("wood", (0.23, 0.11, 0.045), 0.7)


def wood_dark():
    return material("wood-dark", (0.075, 0.033, 0.016), 0.6)


def brass():
    return material("brass", (0.72, 0.47, 0.13), 0.32, 0.9)


def iron():
    return material("iron", (0.035, 0.035, 0.038), 0.45, 0.8)


def steel():
    return material("steel", (0.34, 0.38, 0.39), 0.38, 0.7)


def red():
    return material("red", (0.36, 0.012, 0.01), 0.55)


def gold():
    return material("gold", (0.86, 0.55, 0.06), 0.4, 0.5)


def cream():
    return material("cream", (0.72, 0.64, 0.45), 0.9)


def paper():
    return material("paper", (0.78, 0.72, 0.55), 0.95)


def white():
    return material("white", (0.72, 0.74, 0.72), 0.55)


def linen():
    return material("linen", (0.55, 0.56, 0.5), 0.95)


def ink():
    return material("ink", (0.01, 0.01, 0.012), 0.6)


def bulb():
    return material("bulb", (1.0, 0.72, 0.36), 0.3, glow=5.0)


def blue():
    return material("blue", (0.02, 0.06, 0.24), 0.5)


def green():
    return material("green", (0.03, 0.15, 0.075), 0.55)


def velvet():
    return material("velvet", (0.11, 0.012, 0.16), 0.95)


def straw():
    return material("straw", (0.5, 0.33, 0.1), 0.95)


def rope():
    return material("rope", (0.42, 0.31, 0.17), 0.95)


# Ward Nine.


def enamel():
    return material("enamel", (0.56, 0.55, 0.45), 0.22)


def enamel_green():
    return material("enamel-green", (0.07, 0.14, 0.1), 0.34)


def paint_grey():
    return material("paint-grey", (0.1, 0.12, 0.117), 0.45)


def leather():
    return material("leather", (0.075, 0.035, 0.026), 0.5)


def burnt():
    return material("burnt", (0.012, 0.011, 0.01), 0.92)


def bakelite():
    return material("bakelite", (0.012, 0.01, 0.009), 0.22)


def glass_brown():
    return material("glass-brown", (0.1, 0.032, 0.006), 0.07)


def glass():
    return material("glass", (0.36, 0.44, 0.41), 0.06)


def porcelain():
    return material("porcelain", (0.62, 0.64, 0.58), 0.12)


def wool():
    return material("wool", (0.1, 0.135, 0.15), 1.0)


def book_cloth():
    return material("book-cloth", (0.02, 0.07, 0.045), 0.75)


def wicker():
    return material("wicker", (0.28, 0.16, 0.06), 0.75)


def rubber():
    return material("rubber", (0.02, 0.019, 0.018), 0.85)
