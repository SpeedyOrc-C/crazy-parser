import {assert, test} from "vitest"

import {array, bool, nil, num, obj, str, sequence, asum, ands, eq, where, lazy, Validator} from "../src/json/validate"

test("Boolean", () =>
{
	assert(! (bool(true) instanceof TypeError))
	assert(! (bool(false) instanceof TypeError))

	assert(bool(42) instanceof TypeError)
	assert(bool("foo") instanceof TypeError)
	assert(bool(null) instanceof TypeError)
	assert(bool([]) instanceof TypeError)
	assert(bool({}) instanceof TypeError)
})

test("Number", () =>
{
	assert(! (num(42) instanceof TypeError))
	assert(! (num(3.14) instanceof TypeError))

	assert(num(true) instanceof TypeError)
	assert(num("foo") instanceof TypeError)
	assert(num(null) instanceof TypeError)
	assert(num([]) instanceof TypeError)
	assert(num({}) instanceof TypeError)
})

test("String", () =>
{
	assert(! (str("foo") instanceof TypeError))
	assert(! (str("") instanceof TypeError))

	assert(str(42) instanceof TypeError)
	assert(str(true) instanceof TypeError)
	assert(str(null) instanceof TypeError)
	assert(str([]) instanceof TypeError)
	assert(str({}) instanceof TypeError)
})

test("Null", () =>
{
	assert(! (nil(null) instanceof TypeError))

	assert(nil(42) instanceof TypeError)
	assert(nil(true) instanceof TypeError)
	assert(nil("foo") instanceof TypeError)
	assert(nil([]) instanceof TypeError)
	assert(nil({}) instanceof TypeError)
})

test("Array", () =>
{
	const f = array(num)

	assert(! (f([]) instanceof TypeError))
	assert(! (f([1, 2, 3]) instanceof TypeError))
	assert(! (f([-1, 0, 3.14]) instanceof TypeError))

	assert(f([1, 2, "foo"]) instanceof TypeError)
	assert(f([1, 2, null]) instanceof TypeError)
	assert(f([1, 2, []]) instanceof TypeError)
	assert(f([1, 2, {}]) instanceof TypeError)
	assert(f(["1", "2", "3"]) instanceof TypeError)

	assert(f("foo") instanceof TypeError)
	assert(f(42) instanceof TypeError)
	assert(f(true) instanceof TypeError)
	assert(f(null) instanceof TypeError)
	assert(f({}) instanceof TypeError)
})

type IStudent = {
	name: string
	age: number
	parents: string[]
}

const studentsCorrect: IStudent[] = [
	{name: "Alice", age: 12, parents: ["Bob", "Carol"]},
	{name: "David", age: 10, parents: ["Eve", "Frank"]},
]

const studentsIncorrect = [
	{name: "Alice", age: 12, parents: ["Bob", "Carol"]},
	{name: "David", age: "10", parents: ["Eve", "Frank"]}, // age should be number
]

const student = obj({
	name: str,
	age: num,
	parents: array(str),
})

const students = array(student)

test("Object", () =>
{
	assert(! (students(studentsCorrect) instanceof TypeError))

	assert(students(studentsIncorrect) instanceof TypeError)

	assert(students("foo") instanceof TypeError)
	assert(students(42) instanceof TypeError)
	assert(students(true) instanceof TypeError)
	assert(students(null) instanceof TypeError)
	assert(student([]) instanceof TypeError)
})

test("Object with empty fallback", () =>
{
	const student = obj({
		name: str,
		age: num,
		parents: array(str),
	}, {})

	const students = array(student)

	assert(! (students(studentsCorrect) instanceof TypeError))

	assert(students(studentsIncorrect) instanceof TypeError)

	assert(students("foo") instanceof TypeError)
	assert(students(42) instanceof TypeError)
	assert(students(true) instanceof TypeError)
	assert(students(null) instanceof TypeError)
	assert(student([]) instanceof TypeError)
})

test("Object with fallback", () =>
{
	const f = obj({
		name: str,
		age: num,
		parents: array(str),
	}, {
		age: 42,
	})

	assert(f({age: 456, parents: ["789"]}) instanceof TypeError)
	assert(! (f({name: "123", age: 456, parents: ["789"]}) instanceof TypeError))
	assert(! (f({name: "123", age: "456", parents: ["789"]}) instanceof TypeError))
	assert(! (f({name: "123", parents: ["789"]}) instanceof TypeError))
})

test("Array keeps object defaults and drops undeclared keys", () =>
{
	const item = obj({name: str, age: num}, {age: 42})
	const input = [{name: "Alice", extra: true}, {name: "David", age: "10"}]

	assert.deepEqual(array(item)(input), [
		{name: "Alice", age: 42},
		{name: "David", age: 42},
	])
	assert.deepEqual(input, [{name: "Alice", extra: true}, {name: "David", age: "10"}])
})

test("Array preserves holes and keeps object defaults independent", () =>
{
	const fallback = {parents: ["Bob"], settings: {age: 42}}
	const item = obj({parents: array(str), settings: obj({age: num})}, fallback)
	const input = new Array(5)
	input[1] = {}
	input[3] = {parents: null}

	const result = array(item)(input)
	assert(! (result instanceof TypeError))
	assert.equal(result.length, 5)
	assert.deepEqual(Object.keys(result), ["1", "3"])
	assert.deepEqual(result[1].parents, ["Bob"])
	result[1].parents.push("Carol")
	result[1].settings.age++
	assert.deepEqual(result[3].parents, ["Bob"])
	assert.deepEqual(fallback.parents, ["Bob"])
	assert.equal(result[3].settings.age, 42)
	assert.equal(fallback.settings.age, 42)
})

test("Array still copies unchanged input data", () =>
{
	const item = {parents: ["Bob"]}
	const result = array(eq(item))([item])
	assert(! (result instanceof TypeError))
	result[0].parents.push("Carol")
	assert.deepEqual(item.parents, ["Bob"])
})

test("Validators can return functions and class instances", () =>
{
	class Box
	{
		constructor(readonly value: number) {}
	}

	const box = new Box(42)
	const method = () => box
	const defaults = obj({method: eq(method), box: eq(box)}, {method, box})
	const items = array(defaults)([{}])
	assert(! (items instanceof TypeError))
	assert.strictEqual(items[0].method, method)
	assert.strictEqual(items[0].box, box)

	const functions = array(x => () => x)([1])
	assert(! (functions instanceof TypeError))
	assert.equal(functions[0](), 1)
})

test("Array reports the failing index, key and validator error", () =>
{
	const result = array(obj({age: num}))([{age: 12}, {age: "10"}])

	assert(result instanceof TypeError)
	assert.equal(result.message, "Invalid index 1: Invalid key age: Expected number, got \"10\"")
})

test("Sequence", () =>
{
	const f = sequence(str, num, array(str))

	assert(! (f(["foo", 42, ["bar", "baz"]]) instanceof TypeError))

	assert(f(42) instanceof TypeError)
	assert(f(["foo", 42]) instanceof TypeError)
	assert(f([42, 42, ["bar", "baz"]]) instanceof TypeError)
	assert(f(["foo", "foo", ["bar", "baz"]]) instanceof TypeError)
	assert(f(["foo", 42, [42, "baz"]]) instanceof TypeError)
})

test("Sequence keeps the validated value at each position", () =>
{
	const item = obj({b: num, c: num}, {c: 3})
	const f = sequence(str, item, array(item))
	const input = ["items", {b: 100, d: 4}, [{b: 5}]]

	assert.deepEqual(f(input), ["items", {b: 100, c: 3}, [{b: 5, c: 3}]])
	assert.deepEqual(input, ["items", {b: 100, d: 4}, [{b: 5}]])
})

test("Sum of Alternatives", () =>
{
	const f = asum(str, num, nil)

	assert(! (f("foo") instanceof TypeError))
	assert(! (f(42) instanceof TypeError))
	assert(! (f(null) instanceof TypeError))

	assert(f(true) instanceof TypeError)
	assert(f([]) instanceof TypeError)
	assert(f({}) instanceof TypeError)
})

test("Intersection", () =>
{
	const f = ands(
		obj({a: eq(1 as const)}),
		obj({b: eq(2 as const)}),
		obj({c: eq(3 as const)}),
	)

	assert(! (f({a: 1, b: 2, c: 3}) instanceof TypeError))

	assert((f({a: 3, b: 2, c: 1}) instanceof TypeError))

	assert(f({a: 1, b: 2}) instanceof TypeError)
	assert(f({a: 1, c: 3}) instanceof TypeError)
	assert(f({b: 2, c: 3}) instanceof TypeError)
	assert(f({a: 1}) instanceof TypeError)
	assert(f({b: 2}) instanceof TypeError)
	assert(f({c: 3}) instanceof TypeError)
	assert(f({}) instanceof TypeError)
})

test("Equal", () =>
{
	assert(! (eq(42)(42) instanceof TypeError))
	assert(! (eq("foo")("foo") instanceof TypeError))
	assert(! (eq(true)(true) instanceof TypeError))
	assert(! (eq(null)(null) instanceof TypeError))

	assert(eq(42)(43) instanceof TypeError)
	assert(eq("foo")("bar") instanceof TypeError)
	assert(eq(true)(false) instanceof TypeError)
	assert(eq(null)(0) instanceof TypeError)
})

test("Conditional", () =>
{
	const f = where(num, x => x >= 42)

	assert(! (f(42) instanceof TypeError))
	assert(! (f(100) instanceof TypeError))

	assert(f(41) instanceof TypeError)
	assert(f(true) instanceof TypeError)
})

test("Recursive", () =>
{
	type Foo = "." | ["A", Foo] | ["B", Foo]

	const stop = eq("." as const)

	const a: () => Validator<Foo> = () => lazy(() =>
		asum(eq("." as const), sequence(eq("A" as const), b())))

	const b: () => Validator<Foo> = () => lazy(() =>
		asum(eq("." as const), sequence(eq("B" as const), a())))

	const f = asum(stop, a(), b())

	assert(! (f(".") instanceof TypeError))
	assert(! (f(["A", "."]) instanceof TypeError))
	assert(! (f(["A", ["B", "."]]) instanceof TypeError))
	assert(! (f(["A", ["B", ["A", "."]]]) instanceof TypeError))
	assert(! (f(["A", ["B", ["A", ["B", "."]]]]) instanceof TypeError))
	assert(! (f(["B", ["A", ["B", ["A", "."]]]]) instanceof TypeError))

	assert((f(["A", ["B", ["A", ["B", ["B", "."]]]]]) instanceof TypeError))
	assert((f(["B", ["A", ["B", ["A", ["A", "."]]]]]) instanceof TypeError))
	assert((f(["A", "B"]) instanceof TypeError))
	assert((f(["B", "A"]) instanceof TypeError))
})

test("Nested Partial", () => {
	const f = obj({a: obj({b: num, c: num}, {b: 2, c: 3})}, {a: {b: 2, c: 3}})
	const y = f({a: {b: 100, d: 114514}})

	assert(! (y instanceof TypeError))
	assert(y.a.b == 100)
	assert(y.a.c == 3)
	assert(!("d" in y.a))
})
